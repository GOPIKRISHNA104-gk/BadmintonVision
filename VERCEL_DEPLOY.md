# Vercel Deployment Guide

This project is configured for deployment on Vercel.

## Configuration Files
- `vercel.json`: Contains routing rules to handle API requests via serverless functions and serve the frontend as a SPA.
- `api/index.ts`: The entry point for the Vercel Serverless Function that runs the Express backend.

## Prerequisites
1.  **Vercel Account**: Sign up at [vercel.com](https://vercel.com).
2.  **Vercel CLI** (Optional): Install via `npm i -g vercel`.
3.  **Firebase Credentials**: You will need your Firebase service account JSON.

## Environment Variables
The following environment variables must be set in your Vercel project settings:

-   `FIREBASE_SERVICE_ACCOUNT`: The contents of your Firebase service account JSON file.
    -   Go to Project Settings > Environment Variables in Vercel.
    -   Add `FIREBASE_SERVICE_ACCOUNT` and paste the entire JSON content as the value.

## Deployment Steps

### Option 1: Via Vercel Dashboard (GitHub/GitLab/Bitbucket)
1.  Push your code to a git repository.
2.  Import the project in Vercel.
3.  Select **Vite** as the framework (it should be detected automatically).
4.  Configure the environment variables as mentioned above.
5.  Deploy.

### Option 2: Via Vercel CLI
1.  Run `vercel login` if you haven't already.
2.  Run `vercel` in the project root.
3.  Follow the prompts.
    -   Set up and deploy? **Yes**
    -   Link to existing project? **No**
    -   Project name: **badminton-vision** (or your choice)
    -   In which directory is your code located? **./**
    -   Want to modify these settings? **No** (The detected settings usually work, or it will use `vercel.json`).
4.  Set the environment variables using `vercel env add` or in the dashboard after the first deployment attempt (which might fail without them).

## Notes
-   **Static Assets**: The frontend is built to `dist/public` and served statically.
-   **API**: Backend routes are available at `/api/*`.
-   **WebSockets**: Vercel Serverless Functions do not support persistent WebSockets. The Digital Twin simulation features (if any) relying on `ws://` connections may not function as expected in this deployment.
