# Architect Kanban Board

A professional, real-time Kanban board application built with React, Tailwind CSS, and Firebase.

## Features

- **Google Authentication**: Secure login using Google accounts.
- **Real-time Sync**: Instant data synchronization across devices using Firebase Firestore.
- **Kanban Workflow**: Drag and drop tasks between "To Do", "In Progress", and "Completed" columns.
- **Task Management**: Create, edit, and delete tasks with title, description, and priority levels.
- **Search & Filter**: Quickly find tasks by title/description or filter by priority (Low, Medium, High).
- **Responsive Design**: Polished UI that works on desktop and mobile.

## Tech Stack

- **Frontend**: React 18, Vite, TypeScript
- **Styling**: Tailwind CSS
- **Animations**: Framer Motion
- **Database & Auth**: Firebase (Firestore & Auth)
- **Drag & Drop**: @hello-pangea/dnd

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone <your-repo-url>
   cd architect-kanban
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

### Firebase Configuration

The application uses a pre-configured Firebase project. The configuration is located in `src/firebase-applet-config.json`. 

To use your own Firebase project:
1. Create a new project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** (Google Provider) and **Firestore Database**.
3. Add your web app configuration to `src/firebase-applet-config.json`.
4. Add your domain (e.g., `localhost`, `your-app.vercel.app`) to the **Authorized Domains** in Firebase Authentication settings.

## License

MIT
