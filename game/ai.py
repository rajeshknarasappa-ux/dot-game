"""Python AI opponent for DOT GAME with 10-level difficulty scaling."""

import random
from typing import List, Tuple
from .engine import DotsAndBoxesGame, Edge


def _edge_completes_box(game: DotsAndBoxesGame, edge: Edge) -> bool:
    et, r, c = edge
    for br, bc in game.adjacent_boxes(et, r, c):
        if game.box_edge_count(br, bc) == 3:
            return True
    return False


def _edge_is_safe(game: DotsAndBoxesGame, edge: Edge) -> bool:
    """An edge is safe if no adjacent box currently has 2 edges (won't create a 3-sided box)."""
    et, r, c = edge
    for br, bc in game.adjacent_boxes(et, r, c):
        if game.box_edge_count(br, bc) == 2:
            return False
    return True


def _count_chain_gain_after_move(game: DotsAndBoxesGame, edge: Edge) -> int:
    """Estimate how many boxes the opponent can greedily capture after we play `edge`."""
    sim = game.clone()
    et, r, c = edge
    if et == "H":
        sim.h_edges[r][c] = 2
    else:
        sim.v_edges[r][c] = 2

    gained = 0
    while True:
        found = False
        for candidate in sim.available_edges():
            if _edge_completes_box(sim, candidate):
                cet, cr, cc = candidate
                if cet == "H":
                    sim.h_edges[cr][cc] = 1
                else:
                    sim.v_edges[cr][cc] = 1
                for br, bc in sim.adjacent_boxes(cet, cr, cc):
                    if sim.boxes[br][bc] == 0 and sim.box_edge_count(br, bc) == 4:
                        sim.boxes[br][bc] = 1
                        gained += 1
                found = True
                break
        if not found:
            break
    return gained


def _hard_hearted_handout_move(
    game: DotsAndBoxesGame, capture_edges: List[Edge], safe_edges: List[Edge]
) -> Edge:
    """
    Expert tactic: if there are no safe edges left and we are in a chain of 2 boxes
    followed by a larger chain, sacrifice the 2nd-to-last box (double-cross) to keep
    control of the next chain.
    """
    # If there's more than 1 capture edge, or safe edges exist, just take the capture.
    if safe_edges or len(capture_edges) != 1:
        return capture_edges[0]

    # Check if taking this single capture leaves another capture (i.e. chain >= 2)
    sim = game.clone()
    et, r, c = capture_edges[0]
    sim.make_move(et, r, c, player=sim.current_player)
    next_captures = [e for e in sim.available_edges() if _edge_completes_box(sim, e)]

    # If taking it opens exactly 1 more box and then forces us to open a big chain (>= 3 boxes)
    if len(next_captures) == 1:
        sim2 = sim.clone()
        et2, r2, c2 = next_captures[0]
        sim2.make_move(et2, r2, c2, player=sim2.current_player)
        rem_safe = [e for e in sim2.available_edges() if _edge_is_safe(sim2, e)]
        rem_cap = [e for e in sim2.available_edges() if _edge_completes_box(sim2, e)]
        if not rem_safe and not rem_cap and sim2.available_edges():
            # Check minimum chain we'd be forced to give away
            min_give = min(_count_chain_gain_after_move(sim2, e) for e in sim2.available_edges())
            if min_give >= 3:
                # Play the double-cross edge instead (the other edge of the next box)
                return next_captures[0]

    return capture_edges[0]


def choose_ai_move(game: DotsAndBoxesGame, ai_skill: float) -> Edge:
    """Select an edge for the AI based on the level's skill (0.0 to 1.0)."""
    edges = game.available_edges()
    if not edges:
        raise ValueError("No available moves for AI.")

    capture_edges = [e for e in edges if _edge_completes_box(game, e)]
    safe_edges = [e for e in edges if _edge_is_safe(game, e)]

    # 1. Capture available 3-sided boxes
    if capture_edges:
        # Rookie AI occasionally misses a capture
        if ai_skill < 0.35 and random.random() > 0.75:
            return random.choice(edges)
        if ai_skill >= 0.92:
            return _hard_hearted_handout_move(game, capture_edges, safe_edges)
        return random.choice(capture_edges)

    # 2. Play safe edges if available
    if safe_edges:
        if ai_skill < 0.40 and random.random() > 0.55:
            return random.choice(edges)
        if ai_skill >= 0.80:
            # Prefer safe edges that leave adjacent boxes with 0 edges over 1 edge
            best_safe = []
            best_score = -999
            for e in safe_edges:
                et, r, c = e
                adj = game.adjacent_boxes(et, r, c)
                # Fewer existing edges in adjacent boxes = more flexible board
                score = -sum(game.box_edge_count(br, bc) for br, bc in adj)
                if score > best_score:
                    best_score = score
                    best_safe = [e]
                elif score == best_score:
                    best_safe.append(e)
            return random.choice(best_safe)
        return random.choice(safe_edges)

    # 3. Forced to open a chain (no captures, no safe moves)
    if ai_skill < 0.55:
        return random.choice(edges)

    # Evaluate chain sizes and pick the smallest sacrifice
    scored = []
    # For large 12x12 grids with many remaining edges, sample if > 40 edges for instant response
    candidates = edges if len(edges) <= 45 else random.sample(edges, 45)
    for e in candidates:
        gain = _count_chain_gain_after_move(game, e)
        scored.append((gain, e))

    min_gain = min(g for g, _ in scored)
    best_sacrifices = [e for g, e in scored if g == min_gain]
    return random.choice(best_sacrifices)
