"""Flask application for DOT GAME – The Ultimate Dot Challenge."""

import os
import uuid
from typing import Dict
from flask import Flask, jsonify, render_template, request, session

from game import DotsAndBoxesGame, LEVELS, choose_ai_move, get_level

app = Flask(__name__)
app.secret_key = os.environ.get("DOT_GAME_SECRET", "dot-game-neon-arena-secret-key")

# Server-side active game store keyed by game_id
ACTIVE_GAMES: Dict[str, DotsAndBoxesGame] = {}


def _default_progress() -> Dict:
    return {
        "unlocked_level": 1,
        "completed_levels": [],
        "wins": 0,
        "losses": 0,
        "draws": 0,
        "games_played": 0,
        "total_boxes_claimed": 0,
        "highest_score": 0,
    }


def _get_progress() -> Dict:
    """Return or initialize campaign progression in the user's Flask session."""
    if "progress" not in session:
        session["progress"] = _default_progress()
    elif "highest_score" not in session["progress"]:
        session["progress"]["highest_score"] = 0
    return session["progress"]


def _record_game_result(game: DotsAndBoxesGame) -> Dict:
    """Update campaign progression and stats when an AI match ends."""
    progress = _get_progress()
    newly_unlocked = None

    if game.mode == "ai":
        progress["games_played"] += 1
        progress["total_boxes_claimed"] += game.scores[1]
        if game.scores[1] > progress.get("highest_score", 0):
            progress["highest_score"] = game.scores[1]

        if game.winner == 1:
            progress["wins"] += 1
            if game.level not in progress["completed_levels"]:
                progress["completed_levels"].append(game.level)
                progress["completed_levels"].sort()
            if game.level >= progress["unlocked_level"] and game.level < len(LEVELS):
                progress["unlocked_level"] = game.level + 1
                newly_unlocked = progress["unlocked_level"]
        elif game.winner == 2:
            progress["losses"] += 1
        else:
            progress["draws"] += 1

        session["progress"] = progress
        session.modified = True

    return {
        "progress": progress,
        "newly_unlocked": newly_unlocked,
    }


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/levels", methods=["GET"])
def api_levels():
    progress = _get_progress()
    unlocked = progress["unlocked_level"]
    completed = set(progress["completed_levels"])

    levels_payload = []
    for lvl in LEVELS:
        d = lvl.to_dict()
        d["unlocked"] = lvl.level <= unlocked
        d["completed"] = lvl.level in completed
        levels_payload.append(d)

    return jsonify({"levels": levels_payload, "progress": progress})


@app.route("/api/progress/reset", methods=["POST"])
def api_reset_progress():
    session["progress"] = _default_progress()
    session.modified = True
    return jsonify({"ok": True, "progress": session["progress"]})


@app.route("/api/progress/sync", methods=["POST"])
def api_sync_progress():
    """Merge saved localStorage progress into Flask session if session is fresh."""
    data = request.get_json(silent=True) or {}
    saved = data.get("progress")
    if not isinstance(saved, dict):
        return jsonify({"error": "Invalid progress payload."}), 400

    current = _get_progress()
    # Merge safely, keeping whichever has higher progression
    current["unlocked_level"] = max(
        int(current.get("unlocked_level", 1)),
        min(len(LEVELS), max(1, int(saved.get("unlocked_level", 1)))),
    )
    merged_completed = sorted(
        {int(x) for x in current.get("completed_levels", []) + saved.get("completed_levels", []) if 1 <= int(x) <= len(LEVELS)}
    )
    current["completed_levels"] = merged_completed
    for key in ("wins", "losses", "draws", "games_played", "total_boxes_claimed", "highest_score"):
        current[key] = max(int(current.get(key, 0)), max(0, int(saved.get(key, 0))))

    session["progress"] = current
    session.modified = True
    return jsonify({"ok": True, "progress": current})


@app.route("/api/game/new", methods=["POST"])
def api_new_game():
    data = request.get_json(silent=True) or {}
    level_num = int(data.get("level", 1))
    mode = data.get("mode", "ai")
    if mode not in ("ai", "pvp"):
        return jsonify({"error": "Invalid mode. Must be 'ai' or 'pvp'."}), 400

    lvl = get_level(level_num)
    if lvl is None:
        return jsonify({"error": "Invalid level number."}), 400

    progress = _get_progress()
    if level_num > progress["unlocked_level"]:
        return jsonify({"error": f"Level {level_num} is locked. Complete Level {level_num - 1} first."}), 403

    game = DotsAndBoxesGame(
        dots=lvl.dots,
        level=lvl.level,
        mode=mode,
        difficulty=lvl.difficulty,
    )
    game_id = str(uuid.uuid4())
    ACTIVE_GAMES[game_id] = game

    # Keep memory bounded
    if len(ACTIVE_GAMES) > 200:
        oldest_key = next(iter(ACTIVE_GAMES))
        ACTIVE_GAMES.pop(oldest_key, None)

    return jsonify(
        {
            "game_id": game_id,
            "level_info": lvl.to_dict(),
            "state": game.to_dict(),
            "progress": progress,
        }
    )


@app.route("/api/game/move", methods=["POST"])
def api_player_move():
    data = request.get_json(silent=True) or {}
    game_id = data.get("game_id")
    game = ACTIVE_GAMES.get(game_id)
    if game is None:
        return jsonify({"error": "Game session not found. Please start a new game."}), 404

    edge_type = str(data.get("edge_type", "")).upper()
    try:
        row = int(data.get("row"))
        col = int(data.get("col"))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid row or col coordinates."}), 400

    if game.mode == "ai" and game.current_player != 1:
        return jsonify({"error": "It is currently the AI's turn."}), 400

    try:
        move_result = game.make_move(edge_type, row, col)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    outcome = None
    if game.game_over:
        outcome = _record_game_result(game)

    return jsonify(
        {
            "move": move_result,
            "state": game.to_dict(),
            "outcome": outcome,
        }
    )


@app.route("/api/game/ai-move", methods=["POST"])
def api_ai_move():
    data = request.get_json(silent=True) or {}
    game_id = data.get("game_id")
    game = ACTIVE_GAMES.get(game_id)
    if game is None:
        return jsonify({"error": "Game session not found."}), 404

    if game.mode != "ai":
        return jsonify({"error": "AI move requested for non-AI game."}), 400
    if game.game_over:
        return jsonify({"error": "Game is already over."}), 400
    if game.current_player != 2:
        return jsonify({"error": "It is not the AI's turn."}), 400

    lvl = get_level(game.level)
    ai_skill = lvl.ai_skill if lvl else 0.5
    edge_type, row, col = choose_ai_move(game, ai_skill)
    move_result = game.make_move(edge_type, row, col, player=2)

    outcome = None
    if game.game_over:
        outcome = _record_game_result(game)

    return jsonify(
        {
            "move": move_result,
            "state": game.to_dict(),
            "outcome": outcome,
        }
    )


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
