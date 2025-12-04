# PP - Planning Poker App

A simple planning poker app for agile teams.

## Features

- Create rooms with unique URLs
- No user accounts required
- Fibonacci number voting (1, 2, 3, 5, 8, 13, 21, 34, 55, 89)
- Real-time voting with reveal functionality
- Statistics: average, standard deviation, outlier highlighting
- Persistent room state
- User name persistence across sessions

## Setup

1. Clone the repository
2. Install dependencies: `npm install`
3. Set up PostgreSQL database and run `schema.sql`
4. Set environment variable `DATABASE_URL` to your PostgreSQL connection string
5. Run: `npm start`

## Deployment to Render

1. Create a Render account
2. Create a new PostgreSQL database (free tier available)
3. Run the schema.sql on your database
4. Create a new Web Service, connect to your GitHub repo
5. Set environment variable `DATABASE_URL` to your Render PostgreSQL URL
6. Deploy

## Usage

- Go to the home page and create a room with a name
- Share the room URL with your team
- Each user enters their name when joining
- Select a Fibonacci number
- Click "Reveal Votes" to show all votes and statistics
