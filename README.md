# CampSmart AI

CampSmart AI is a full-stack web application designed for outdoor enthusiasts, featuring an AI-powered chat assistant, product catalog, and more.

## Architecture

This project is divided into two main components:
- **Backend**: Built with Python and FastAPI, handling the API routes, database interactions (MongoDB), and AI logic.
- **Frontend**: Built with React (and Create React App), providing an interactive and responsive user interface.

## Getting Started

### Backend Setup
1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the FastAPI development server:
   ```bash
   python -m uvicorn server:app --reload
   ```

### Frontend Setup
1. Navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install the dependencies:
   ```bash
   npm install
   ```
3. Start the React development server:
   ```bash
   npm start
   ```

## CI/CD
This project includes GitHub Actions workflows to automatically test the backend and build the frontend upon new pushes.
