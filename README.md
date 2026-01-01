# Ancestry Tracking Web Application

A comprehensive genealogy tree application built with React.js (Frontend) and FastAPI + SQLite (Backend). This application allows you to visualize and manage family trees with an intuitive interface.

## Features

- **Interactive Family Tree Visualization**: Top-to-bottom tree layout using React Flow
- **Add Family Members**: Click the '+' button on any node to add a child
- **Complete Person Information**: Store name, spouse, birth/death dates and places, and descriptions
- **Zoom, Pan, and MiniMap**: Navigate large family trees easily
- **Auto-Layout**: Automatic positioning of nodes to prevent overlaps
- **RESTful API**: FastAPI backend with SQLite database

## Project Structure

```
ancestry/
├── backend/
│   ├── database.py      # Database configuration
│   ├── models.py        # SQLAlchemy models
│   ├── schemas.py       # Pydantic schemas
│   ├── main.py          # FastAPI application
│   └── requirements.txt # Python dependencies
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── App.js       # Main React component
│   │   ├── App.css      # App styles
│   │   ├── PersonNode.js # Custom node component
│   │   ├── PersonNode.css
│   │   ├── api.js       # API service
│   │   ├── index.js     # React entry point
│   │   └── index.css
│   └── package.json     # Node dependencies
└── README.md
```

## Prerequisites

- Python 3.8 or higher
- Node.js 14 or higher
- npm or yarn

## Installation & Setup

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Create a virtual environment (recommended):
```bash
python -m venv venv
```

3. Activate the virtual environment:
   - On Windows:
   ```bash
   venv\Scripts\activate
   ```
   - On macOS/Linux:
   ```bash
   source venv/bin/activate
   ```

4. Install Python dependencies:
```bash
pip install -r requirements.txt
```

5. Run the FastAPI server:
```bash
uvicorn main:app --reload
```

The backend will be available at `http://localhost:8000`

### Frontend Setup

1. Open a new terminal and navigate to the frontend directory:
```bash
cd frontend
```

2. Install Node dependencies:
```bash
npm install
```

3. Start the React development server:
```bash
npm start
```

The frontend will be available at `http://localhost:3000`

## Usage

1. **Viewing the Tree**: The application will automatically load all persons from the database and display them in a tree structure.

2. **Adding a Root Ancestor**: Use the API directly or add a person with `parent_id: null` to create a root ancestor.

3. **Adding Children**: 
   - Click the '+' button on any person node
   - Fill in the form (only Name is required)
   - Click "Add Child" to save

4. **Navigation**:
   - Use mouse wheel to zoom
   - Click and drag to pan
   - Use the minimap in the bottom-right corner for quick navigation
   - Use the controls in the bottom-left for zoom controls

## API Endpoints

- `GET /persons` - Get all persons
- `GET /tree` - Get all persons in tree format (same as /persons)
- `POST /persons` - Create a new person
  ```json
  {
    "name": "John Doe",
    "spouse_name": "Jane Doe",
    "birth_date": "1990-01-01",
    "death_date": null,
    "birth_place": "New York",
    "death_place": null,
    "description": "Family patriarch",
    "parent_id": null
  }
  ```

## Database Schema

The `persons` table contains:
- `id` (Integer, Primary Key)
- `name` (String, Required)
- `spouse_name` (String, Optional)
- `birth_date` (String, Optional)
- `death_date` (String, Optional)
- `birth_place` (String, Optional)
- `death_place` (String, Optional)
- `description` (Text, Optional)
- `parent_id` (Integer, Foreign Key, Optional - null for root ancestors)

## Technologies Used

### Backend
- **FastAPI**: Modern Python web framework
- **SQLAlchemy**: ORM for database operations
- **Pydantic**: Data validation
- **SQLite**: Lightweight database

### Frontend
- **React.js**: UI library
- **React Flow**: Interactive node-based graphs
- **Axios**: HTTP client for API calls
- **CSS3**: Styling

## Development Notes

- The tree layout algorithm automatically positions nodes top-to-bottom
- Nodes are spaced horizontally to prevent overlaps
- The database file (`ancestry.db`) will be created automatically in the backend directory
- CORS is configured to allow requests from `localhost:3000`

## Troubleshooting

1. **Backend not connecting**: Ensure the FastAPI server is running on port 8000
2. **CORS errors**: Check that the backend CORS configuration allows `localhost:3000`
3. **Database errors**: Delete `ancestry.db` and restart the backend to recreate the database
4. **Node installation issues**: Try deleting `node_modules` and `package-lock.json`, then run `npm install` again

## License

This project is open source and available for personal and educational use.

