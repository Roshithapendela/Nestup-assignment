# NestUp Work Process Tracker

Submission project for the NestUp Work Management intern assignment.

## Assignment Coverage

- Users: `admin` and `member` roles with role-based route protection
- Auth: register/login with JWT-based authorization
- Work Items: create, assign, track progress, status, priority, skills
- Dependencies: full/partial dependencies with threshold support
- Dependency logic: block/unblock with cascade updates
- Validation: circular dependency detection and rejection
- Dashboards: role-aware dashboard data and UI sections
- Process visualization: workload, bottlenecks, and dependency links

## Tech Stack

- Backend: Node.js, Express, MongoDB (Mongoose), JWT, bcrypt
- Frontend: React (Vite), Axios, CSS

## Project Structure

- `backend/` Express API + MongoDB models/controllers/routes
- `frontend/` React UI for auth, work items, dependency management, dashboards

## Run Locally

### 1) Backend

```bash
cd backend
npm install
npm run dev
```

Environment variables in `backend/.env`:

```env
PORT=5000
MONGO_URI=<your_mongodb_connection_string>
JWT_SECRET=<your_jwt_secret>
```

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Optional frontend env in `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

## Deploy

### Backend on Render

1. Create a new Web Service from the `backend/` folder.
2. Set build/start settings:

- Build command: `npm install`
- Start command: `npm start`

3. Add environment variables:

- `MONGO_URI` = your MongoDB connection string
- `JWT_SECRET` = a strong secret
- `FRONTEND_URL` = your deployed frontend URL, for example `https://your-app.vercel.app`

4. Deploy and copy the service URL.

### Frontend on Vercel

1. Import the `frontend/` folder as a Vercel project.
2. Set environment variable:

- `VITE_API_URL` = your Render backend URL with `/api`, for example `https://your-api.onrender.com/api`

3. The included `frontend/vercel.json` handles the build and SPA rewrite.
4. Deploy and test login, work items, dependencies, and dashboard screens.

### After Deployment

1. Update `frontend/.env` locally only if you are testing against deployed APIs.
2. Re-check that backend `FRONTEND_URL` matches the exact Vercel domain.
3. Use the live app to verify login, create work item, create dependency, and dashboard behavior.

## Key API Endpoints

- Auth
  - `POST /api/users/register`
  - `POST /api/users/login`
- Users (admin)
  - `GET /api/users`
- Work Items
  - `POST /api/work-items` (admin)
  - `GET /api/work-items` (admin)
  - `GET /api/work-items/my` (member)
  - `PUT /api/work-items/:id/admin` (admin)
  - `PUT /api/work-items/:id/self` (member)
  - `PUT /api/work-items/:id` (backward-compatible role-aware)
- Dependencies
  - `POST /api/dependencies` (admin)
- Dashboard
  - `GET /api/dashboard/admin`
  - `GET /api/dashboard/member`

## Notes

- Notifications auto-dismiss after a short timeout.
- Work item assignee role is highlighted in the UI.
- Existing legacy blocked tasks were migrated to `in-progress` when they matched auto-blocked conditions.
