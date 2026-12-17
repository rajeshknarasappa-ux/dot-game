"""Core Dots and Boxes game engine in Python."""

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple


Edge = Tuple[str, int, int]  # ("H" or "V", row, col)


@dataclass
class DotsAndBoxesGame:
    dots: int
    level: int = 1
    mode: str = "ai"  # "ai" or "pvp"
    difficulty: str = "Rookie"
    current_player: int = 1
    moves_count: int = 0
    game_over: bool = False
    winner: Optional[int] = None  # 1, 2, or 0 for draw
    h_edges: List[List[int]] = field(init=False)
    v_edges: List[List[int]] = field(init=False)
    boxes: List[List[int]] = field(init=False)
    scores: Dict[int, int] = field(default_factory=lambda: {1: 0, 2: 0})
    recent_moves: List[Dict] = field(default_factory=list)

    def __post_init__(self) -> None:
        if self.dots < 3 or self.dots > 15:
            raise ValueError("Grid size must be between 3 and 15 dots.")
        b = self.dots - 1
        self.h_edges = [[0 for _ in range(b)] for _ in range(self.dots)]
        self.v_edges = [[0 for _ in range(self.dots)] for _ in range(b)]
        self.boxes = [[0 for _ in range(b)] for _ in range(b)]

    @property
    def boxes_per_side(self) -> int:
        return self.dots - 1

    @property
    def total_boxes(self) -> int:
        return self.boxes_per_side * self.boxes_per_side

    @property
    def completed_boxes(self) -> int:
        return self.scores[1] + self.scores[2]

    def is_valid_edge(self, edge_type: str, row: int, col: int) -> bool:
        b = self.boxes_per_side
        if edge_type == "H":
            return 0 <= row < self.dots and 0 <= col < b and self.h_edges[row][col] == 0
        if edge_type == "V":
            return 0 <= row < b and 0 <= col < self.dots and self.v_edges[row][col] == 0
        return False

    def available_edges(self) -> List[Edge]:
        edges: List[Edge] = []
        b = self.boxes_per_side
        for r in range(self.dots):
            for c in range(b):
                if self.h_edges[r][c] == 0:
                    edges.append(("H", r, c))
        for r in range(b):
            for c in range(self.dots):
                if self.v_edges[r][c] == 0:
                    edges.append(("V", r, c))
        return edges

    def box_edge_count(self, br: int, bc: int) -> int:
        count = 0
        if self.h_edges[br][bc] != 0:
            count += 1
        if self.h_edges[br + 1][bc] != 0:
            count += 1
        if self.v_edges[br][bc] != 0:
            count += 1
        if self.v_edges[br][bc + 1] != 0:
            count += 1
        return count

    def adjacent_boxes(self, edge_type: str, row: int, col: int) -> List[Tuple[int, int]]:
        b = self.boxes_per_side
        adj: List[Tuple[int, int]] = []
        if edge_type == "H":
            if row > 0:
                adj.append((row - 1, col))
            if row < b:
                adj.append((row, col))
        elif edge_type == "V":
            if col > 0:
                adj.append((row, col - 1))
            if col < b:
                adj.append((row, col))
        return adj

    def _player_label(self, player: int) -> str:
        if player == 1:
            return "Player 1"
        return f"Computer ({self.difficulty})" if self.mode == "ai" else "Player 2"

    def make_move(self, edge_type: str, row: int, col: int, player: Optional[int] = None) -> Dict:
        if self.game_over:
            raise ValueError("Game is already over.")

        active_player = self.current_player if player is None else player
        if active_player != self.current_player:
            raise ValueError("Not this player's turn.")

        edge_type = edge_type.upper()
        if not self.is_valid_edge(edge_type, row, col):
            raise ValueError(f"Invalid or already claimed edge: {edge_type}({row},{col})")

        if edge_type == "H":
            self.h_edges[row][col] = active_player
        else:
            self.v_edges[row][col] = active_player

        self.moves_count += 1

        newly_completed: List[Tuple[int, int]] = []
        for br, bc in self.adjacent_boxes(edge_type, row, col):
            if self.boxes[br][bc] == 0 and self.box_edge_count(br, bc) == 4:
                self.boxes[br][bc] = active_player
                self.scores[active_player] += 1
                newly_completed.append((br, bc))

        label = self._player_label(active_player)
        if newly_completed:
            box_word = "box" if len(newly_completed) == 1 else "boxes"
            msg = f"{label} completed +{len(newly_completed)} {box_word}! Extra turn!"
        else:
            msg = f"{label} drew {edge_type}({row},{col})"
            self.current_player = 2 if active_player == 1 else 1

        self.recent_moves.insert(
            0,
            {
                "player": active_player,
                "label": label,
                "edge_type": edge_type,
                "row": row,
                "col": col,
                "boxes_completed": len(newly_completed),
                "message": msg,
            },
        )
        # Keep recent moves bounded for fast payloads
        if len(self.recent_moves) > 30:
            self.recent_moves = self.recent_moves[:30]

        if self.completed_boxes >= self.total_boxes:
            self.game_over = True
            if self.scores[1] > self.scores[2]:
                self.winner = 1
            elif self.scores[2] > self.scores[1]:
                self.winner = 2
            else:
                self.winner = 0

        return {
            "player": active_player,
            "edge": [edge_type, row, col],
            "completed_boxes": newly_completed,
            "extra_turn": len(newly_completed) > 0 and not self.game_over,
            "message": msg,
            "state": self.to_dict(),
        }

    def clone(self) -> "DotsAndBoxesGame":
        copy = DotsAndBoxesGame(
            dots=self.dots,
            level=self.level,
            mode=self.mode,
            difficulty=self.difficulty,
            current_player=self.current_player,
            moves_count=self.moves_count,
            game_over=self.game_over,
            winner=self.winner,
        )
        copy.h_edges = [row[:] for row in self.h_edges]
        copy.v_edges = [row[:] for row in self.v_edges]
        copy.boxes = [row[:] for row in self.boxes]
        copy.scores = dict(self.scores)
        return copy

    def to_dict(self) -> Dict:
        total = self.total_boxes
        completed = self.completed_boxes
        progress = int(round((completed / total) * 100)) if total > 0 else 0
        return {
            "dots": self.dots,
            "boxes_per_side": self.boxes_per_side,
            "level": self.level,
            "mode": self.mode,
            "difficulty": self.difficulty,
            "current_player": self.current_player,
            "moves_count": self.moves_count,
            "game_over": self.game_over,
            "winner": self.winner,
            "h_edges": self.h_edges,
            "v_edges": self.v_edges,
            "boxes": self.boxes,
            "scores": {"1": self.scores[1], "2": self.scores[2]},
            "completed_boxes": completed,
            "total_boxes": total,
            "progress_pct": progress,
            "recent_moves": self.recent_moves,
        }
