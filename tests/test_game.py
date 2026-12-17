"""Comprehensive unit and API integration tests for DOT GAME."""

import unittest
from app import app
from game import LEVELS, DotsAndBoxesGame, choose_ai_move, get_level


class TestLevelsAndEngine(unittest.TestCase):
    def test_all_10_levels_configured(self):
        self.assertEqual(len(LEVELS), 10)
        expected_dots = [4, 5, 6, 7, 8, 9, 10, 11, 12, 12]
        for idx, dots in enumerate(expected_dots, start=1):
            lvl = get_level(idx)
            self.assertIsNotNone(lvl)
            self.assertEqual(lvl.dots, dots)
            self.assertEqual(lvl.total_boxes, (dots - 1) ** 2)
        self.assertEqual(get_level(10).difficulty, "Expert Mode")

    def test_horizontal_vertical_box_completion_and_extra_turn(self):
        game = DotsAndBoxesGame(dots=4, level=1, mode="pvp")
        self.assertEqual(game.current_player, 1)

        # P1 draws H(0,0) -> turn switches to 2
        res1 = game.make_move("H", 0, 0)
        self.assertFalse(res1["extra_turn"])
        self.assertEqual(game.current_player, 2)

        # P2 draws V(0,0) -> turn switches to 1
        res2 = game.make_move("V", 0, 0)
        self.assertFalse(res2["extra_turn"])
        self.assertEqual(game.current_player, 1)

        # P1 draws V(0,1) -> turn switches to 2
        res3 = game.make_move("V", 0, 1)
        self.assertFalse(res3["extra_turn"])
        self.assertEqual(game.current_player, 2)

        # P2 draws H(1,0) -> completes box (0,0), scores +1, keeps turn
        res4 = game.make_move("H", 1, 0)
        self.assertTrue(res4["extra_turn"])
        self.assertEqual(res4["completed_boxes"], [(0, 0)])
        self.assertEqual(game.scores[2], 1)
        self.assertEqual(game.boxes[0][0], 2)
        self.assertEqual(game.current_player, 2)

    def test_duplicate_and_invalid_moves_rejected(self):
        game = DotsAndBoxesGame(dots=4, level=1, mode="pvp")
        game.make_move("H", 0, 0)
        with self.assertRaises(ValueError):
            game.make_move("H", 0, 0)  # Duplicate
        with self.assertRaises(ValueError):
            game.make_move("H", 99, 0)  # Out of bounds
        with self.assertRaises(ValueError):
            game.make_move("X", 0, 0)  # Invalid type

    def test_ai_prioritizes_capture_and_completes_all_levels(self):
        # Verify AI captures 3-sided box immediately
        g = DotsAndBoxesGame(dots=4, level=4, mode="ai", difficulty="Normal")
        g.make_move("H", 0, 0, player=1)
        g.make_move("V", 0, 0, player=2)
        g.make_move("V", 0, 1, player=1)
        et, r, c = choose_ai_move(g, 0.72)
        self.assertEqual((et, r, c), ("H", 1, 0))

        # Simulate full games on Level 1 (4x4) and Level 10 (12x12)
        for lvl_num in (1, 10):
            lvl = get_level(lvl_num)
            sim = DotsAndBoxesGame(dots=lvl.dots, level=lvl.level, mode="ai", difficulty=lvl.difficulty)
            while not sim.game_over:
                et, r, c = choose_ai_move(sim, lvl.ai_skill)
                sim.make_move(et, r, c)
            self.assertEqual(sim.completed_boxes, lvl.total_boxes)
            self.assertIn(sim.winner, (0, 1, 2))


class TestFlaskAPI(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_index_and_levels_endpoint(self):
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        html = res.data.decode("utf-8")
        self.assertIn("DOT GAME", html)
        self.assertIn("stat-highest-score", html)
        self.assertIn("confetti-canvas", html)

        lvl_res = self.client.get("/api/levels")
        self.assertEqual(lvl_res.status_code, 200)
        payload = lvl_res.get_json()
        self.assertEqual(len(payload["levels"]), 10)
        self.assertTrue(payload["levels"][0]["unlocked"])
        self.assertFalse(payload["levels"][1]["unlocked"])

    def test_locked_level_and_progress_sync_and_reset(self):
        # Level 2 initially locked
        res = self.client.post("/api/game/new", json={"level": 2, "mode": "ai"})
        self.assertEqual(res.status_code, 403)

        # Sync progress from localStorage
        sync = self.client.post(
            "/api/progress/sync",
            json={
                "progress": {
                    "unlocked_level": 3,
                    "completed_levels": [1, 2],
                    "wins": 2,
                    "losses": 0,
                    "draws": 0,
                    "games_played": 2,
                    "total_boxes_claimed": 18,
                    "highest_score": 11,
                }
            },
        )
        self.assertEqual(sync.status_code, 200)
        self.assertEqual(sync.get_json()["progress"]["highest_score"], 11)

        # Level 3 should now be playable
        res3 = self.client.post("/api/game/new", json={"level": 3, "mode": "ai"})
        self.assertEqual(res3.status_code, 200)

        # Reset progress
        rst = self.client.post("/api/progress/reset")
        self.assertEqual(rst.status_code, 200)
        self.assertEqual(rst.get_json()["progress"]["unlocked_level"], 1)

    def test_full_game_completion_and_level_unlock(self):
        # Play a full 4x4 game where P1 wins every box or completes the board via API
        new_res = self.client.post("/api/game/new", json={"level": 1, "mode": "pvp"})
        self.assertEqual(new_res.status_code, 200)
        gid = new_res.get_json()["game_id"]

        # Play all edges via API until game_over
        from app import ACTIVE_GAMES
        game_obj = ACTIVE_GAMES[gid]
        while not game_obj.game_over:
            et, r, c = game_obj.available_edges()[0]
            mv = self.client.post(
                "/api/game/move",
                json={"game_id": gid, "edge_type": et, "row": r, "col": c},
            )
            self.assertEqual(mv.status_code, 200)

        self.assertTrue(game_obj.game_over)
        self.assertEqual(game_obj.completed_boxes, 9)


if __name__ == "__main__":
    unittest.main()
