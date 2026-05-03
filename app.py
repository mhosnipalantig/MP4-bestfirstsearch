from flask import Flask, jsonify, render_template, make_response
import random
import heapq

app = Flask(__name__)

@app.after_request
def add_cors(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    return response

GOAL = (1, 2, 3, 4, 5, 6, 7, 8, 0)

def manhattan_distance(state):
    """Calculate Manhattan distance heuristic."""
    distance = 0
    for i, val in enumerate(state):
        if val == 0:
            continue
        goal_idx = GOAL.index(val)
        curr_row, curr_col = divmod(i, 3)
        goal_row, goal_col = divmod(goal_idx, 3)
        distance += abs(curr_row - goal_row) + abs(curr_col - goal_col)
    return distance

def get_neighbors(state):
    """Get all valid neighbor states with move direction."""
    neighbors = []
    blank = state.index(0)
    row, col = divmod(blank, 3)
    moves = [(-1, 0, 'Up'), (1, 0, 'Down'), (0, -1, 'Left'), (0, 1, 'Right')]

    for dr, dc, direction in moves:
        nr, nc = row + dr, col + dc
        if 0 <= nr < 3 and 0 <= nc < 3:
            new_state = list(state)
            swap_idx = nr * 3 + nc
            moved_tile = new_state[swap_idx]
            new_state[blank], new_state[swap_idx] = new_state[swap_idx], new_state[blank]
            neighbors.append((tuple(new_state), direction, moved_tile))
    return neighbors

def is_solvable(state):
    """Check if a puzzle state is solvable using inversion count."""
    tiles = [t for t in state if t != 0]
    inversions = sum(
        1 for i in range(len(tiles))
        for j in range(i + 1, len(tiles))
        if tiles[i] > tiles[j]
    )
    return inversions % 2 == 0

def best_first_search(start):
    """
    Best First Search using Manhattan distance as heuristic.
    Returns visited states and solution path.
    """
    start = tuple(start)
    if start == GOAL:
        return {"path": [list(start)], "moves": [None], "visited": [list(start)], "solved": True}

    visited_order = []
    visited_set = set()
    parent = {start: None}
    move_info = {start: None}

    counter = 0
    heap = [(manhattan_distance(start), counter, start)]

    while heap:
        h, _, current = heapq.heappop(heap)

        if current in visited_set:
            continue

        visited_set.add(current)
        visited_order.append(list(current))

        if current == GOAL:
            # Reconstruct path
            path, moves = [], []
            node = current
            while node is not None:
                path.append(list(node))
                moves.append(move_info[node])
                node = parent[node]
            path.reverse()
            moves.reverse()
            return {
                "path": path,
                "moves": moves,
                "visited": visited_order,
                "solved": True,
                "stats": {
                    "visited_count": len(visited_order),
                    "path_length": len(path) - 1
                }
            }

        for neighbor, direction, tile in get_neighbors(current):
            if neighbor not in visited_set:
                parent[neighbor] = current
                move_info[neighbor] = {"dir": direction, "tile": tile}
                counter += 1
                heapq.heappush(heap, (manhattan_distance(neighbor), counter, neighbor))

        if len(visited_order) > 10000:
            break

    return {"solved": False, "visited": visited_order, "message": "No solution found"}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/new-puzzle')
def new_puzzle():
    """Generate a new random solvable puzzle."""
    while True:
        state = list(range(9))
        random.shuffle(state)
        if is_solvable(state) and tuple(state) != GOAL:
            break
    return jsonify({
        "state": state,
        "heuristic": manhattan_distance(tuple(state)),
        "goal": list(GOAL)
    })

@app.route('/api/solve/<path:state_str>')
def solve(state_str):
    """Solve the puzzle from a given state."""
    try:
        state = list(map(int, state_str.split(',')))
        if len(state) != 9 or set(state) != set(range(9)):
            return jsonify({"error": "Invalid state"}), 400
        if not is_solvable(state):
            return jsonify({"error": "Puzzle is not solvable"}), 400
        result = best_first_search(state)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/heuristic/<path:state_str>')
def heuristic(state_str):
    """Get heuristic value for a state."""
    try:
        state = tuple(map(int, state_str.split(',')))
        return jsonify({"heuristic": manhattan_distance(state)})
    except:
        return jsonify({"error": "Invalid state"}), 400

if __name__ == '__main__':
    app.run(debug=True, port=5000)
