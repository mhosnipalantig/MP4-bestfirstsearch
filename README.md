# 8-Puzzle — Best First Search (Flask)

## Setup

```bash
pip install -r requirements.txt
python app.py
```

Then open http://localhost:5000 in your browser.

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/` | Serves the frontend UI |
| GET | `/api/new-puzzle` | Generate a random solvable puzzle |
| GET | `/api/solve/<state>` | Run Best First Search on `state` (comma-separated) |
| GET | `/api/heuristic/<state>` | Get Manhattan distance for a state |

### Example

```bash
# Generate new puzzle
curl http://localhost:5000/api/new-puzzle

# Solve a specific state
curl http://localhost:5000/api/solve/1,2,3,4,0,6,7,5,8
```

## Algorithm

Best First Search with **Manhattan Distance** heuristic:
- Uses a min-heap (priority queue) ordered by `h(n)` = sum of Manhattan distances of all tiles from goal
- Expands lowest-heuristic node first
- Tracks all visited states and reconstructs path via parent map

## Project Structure

```
8puzzle/
├── app.py              # Flask backend + BFS algorithm
├── requirements.txt
└── templates/
    └── index.html      # Frontend UI
```
