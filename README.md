# DOT GAME – The Ultimate Dot Challenge

A responsive, dark-neon Dots & Boxes web application built with **Python Flask**, **HTML5**, **CSS3**, and **JavaScript**. Designed as a clean, modular AIML mini-project featuring a 10-level escalating campaign, an adaptive Python AI opponent, local 2-player multiplayer, and live match telemetry.

## Features
- **10 Campaign Levels**: Progress from `4×4` (Rookie) up to `12×12` (Expert Mode). Completing a level against the AI automatically unlocks the next level.
- **Adaptive Python AI**:
  - Identifies and captures 3-sided boxes immediately.
  - Prioritizes safe moves to avoid gifting easy boxes.
  - Evaluates chain length on forced sacrifices and applies double-cross/hard-hearted handout tactics at higher difficulties.
- **Two Game Modes**:
  - **Single Player (vs AI)**: Battle the Python Neon AI across 10 difficulty tiers.
  - **2-Player Local Mode**: Blue (`Player 1`) vs Red (`Player 2`) on the same device.
- **Statistics & Persistence**: Tracks Total Games Played, Wins, Losses/Draws, Win Rate, Total Boxes Claimed, Highest Score, and Levels Completed using Flask sessions + `localStorage` sync.
- **Rich UX**: Web Audio API sound effects, box-claim animations, winning confetti celebration, pause/resume overlay, restart confirmation, and responsive desktop/tablet/mobile layout.

## Project Structure
```text
dot game/
├── app.py                  # Flask application, session progress & REST API routes
├── requirements.txt        # Python dependencies (Flask)
├── README.md               # Project documentation & setup guide
├── game/
│   ├── __init__.py         # Package exports
│   ├── levels.py           # 10 campaign level definitions (4x4 to 12x12 Expert)
│   ├── engine.py           # DotsAndBoxesGame state, validation, scoring & turns
│   └── ai.py               # Python AI decision-making engine
├── templates/
│   └── index.html          # Single-page dashboard (Home, Levels, Stats, How to Play, Arena)
├── static/
│   ├── css/
│   │   └── style.css       # Dark neon gaming theme & responsive styles
│   └── js/
│       ├── sound.js        # Web Audio API synthesized sound effects
│       ├── board.js        # Interactive SVG Dots & Boxes board renderer
│       └── app.js          # Frontend controller, API sync, timer & confetti
└── tests/
    └── test_game.py        # Automated unit & API integration tests
```

## Installation & Running Locally

1. **Install dependencies**:
   ```powershell
   py -m pip install -r requirements.txt
   ```
2. **Run the Flask server**:
   ```powershell
   py app.py
   ```
3. **Open in browser**:
   Visit `http://127.0.0.1:5000`

## Running Tests
```powershell
py -m unittest discover -s tests -v
```
