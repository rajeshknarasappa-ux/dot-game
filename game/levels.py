"""Level definitions for the 10-stage DOT GAME campaign."""

from dataclasses import dataclass, asdict
from typing import Dict, List, Optional


@dataclass(frozen=True)
class LevelConfig:
    level: int
    name: str
    dots: int
    difficulty: str
    ai_skill: float
    tip_title: str
    tip: str
    description: str

    @property
    def boxes_per_side(self) -> int:
        return self.dots - 1

    @property
    def total_boxes(self) -> int:
        return self.boxes_per_side * self.boxes_per_side

    def to_dict(self) -> Dict:
        data = asdict(self)
        data["grid_label"] = f"{self.dots}\u00d7{self.dots}"
        data["total_boxes"] = self.total_boxes
        return data


LEVELS: List[LevelConfig] = [
    LevelConfig(
        level=1,
        name="Neon Initiate",
        dots=4,
        difficulty="Rookie",
        ai_skill=0.25,
        tip_title="BEGINNER TIP",
        tip="Complete the 4th side of any square to claim it and earn an extra turn.",
        description="A compact 4\u00d74 dot grid (9 boxes). Learn the basics and claim your first victory.",
    ),
    LevelConfig(
        level=2,
        name="Cyber Spark",
        dots=5,
        difficulty="Easy",
        ai_skill=0.45,
        tip_title="BEGINNER TIP",
        tip="Avoid drawing the 3rd side of a square unless you are ready to sacrifice a chain.",
        description="Step up to 5\u00d75 dots (16 boxes). Watch out for 3-sided traps.",
    ),
    LevelConfig(
        level=3,
        name="Pulse Grid",
        dots=6,
        difficulty="Casual",
        ai_skill=0.60,
        tip_title="TACTICAL TIP",
        tip="Safe moves keep every adjacent box at 0 or 1 drawn edges, denying the AI easy captures.",
        description="A 6\u00d76 dot arena (25 boxes). Start setting up small box chains.",
    ),
    LevelConfig(
        level=4,
        name="Vector Clash",
        dots=7,
        difficulty="Normal",
        ai_skill=0.72,
        tip_title="TACTICAL TIP",
        tip="When forced to open a chain, sacrifice the shortest chain so the AI gains fewer boxes.",
        description="7\u00d77 dots (36 boxes). The AI avoids gifting easy boxes.",
    ),
    LevelConfig(
        level=5,
        name="Plasma Matrix",
        dots=8,
        difficulty="Tactical",
        ai_skill=0.80,
        tip_title="CHAIN STRATEGY",
        tip="Count the length of each open corridor before breaking symmetry in the mid-game.",
        description="8\u00d78 dots (49 boxes). Mid-game chain control becomes decisive.",
    ),
    LevelConfig(
        level=6,
        name="Quantum Mesh",
        dots=9,
        difficulty="Challenging",
        ai_skill=0.86,
        tip_title="CHAIN STRATEGY",
        tip="Leaving 2 boxes in a long chain (double-dealing) lets you keep control of the next turn.",
        description="9\u00d79 dots (64 boxes). Precision chain management is required.",
    ),
    LevelConfig(
        level=7,
        name="Hyper Nexus",
        dots=10,
        difficulty="Hard",
        ai_skill=0.91,
        tip_title="PRO STRATEGY",
        tip="Track parity: on larger grids, controlling who opens the first long chain often decides the match.",
        description="10\u00d710 dots (81 boxes). High-stakes tactical endurance.",
    ),
    LevelConfig(
        level=8,
        name="Void Circuit",
        dots=11,
        difficulty="Very Hard",
        ai_skill=0.95,
        tip_title="PRO STRATEGY",
        tip="Use hard-hearted handouts when a loop or 4-box chain is on the board to retain initiative.",
        description="11\u00d711 dots (100 boxes). Ruthless AI punishes every 3rd-edge mistake.",
    ),
    LevelConfig(
        level=9,
        name="Apex Core",
        dots=12,
        difficulty="Master",
        ai_skill=0.98,
        tip_title="MASTER TIP",
        tip="Calculate chain parity early. Force the AI to open the final sequence of long chains.",
        description="12\u00d712 dots (121 boxes). Near-optimal AI endgame tactics.",
    ),
    LevelConfig(
        level=10,
        name="Omega Singularity",
        dots=12,
        difficulty="Expert Mode",
        ai_skill=1.0,
        tip_title="EXPERT MODE",
        tip="The AI uses double-crosses and parity control. One careless edge can swing 20+ boxes.",
        description="12\u00d712 Expert Mode (121 boxes). The ultimate Dots & Boxes challenge.",
    ),
]


def get_level(level_num: int) -> Optional[LevelConfig]:
    """Return LevelConfig for 1-based level number, or None if invalid."""
    if 1 <= level_num <= len(LEVELS):
        return LEVELS[level_num - 1]
    return None
