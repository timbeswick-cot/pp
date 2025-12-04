require('dotenv').config();
const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const { Client } = require('pg');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = createServer(app);
const io = new Server(server);

const db = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

db.connect();

app.use(express.json());
app.use(express.static('public'));

// API to create room
app.post('/api/rooms', async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Room name required' });
  try {
    const result = await db.query('INSERT INTO rooms (name) VALUES ($1) RETURNING id', [name]);
    res.json({ id: result.rows[0].id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create room' });
  }
});

// Serve room page
app.get('/room/:id', (req, res) => {
  res.sendFile(__dirname + '/public/room.html');
});

// Socket.io
io.on('connection', (socket) => {
  socket.on('join-room', async ({ roomId, userName, userId }) => {
    try {
      let user;
      if (userId) {
        const existing = await db.query('SELECT * FROM users WHERE id = $1 AND room_id = $2', [userId, roomId]);
        if (existing.rows.length > 0) {
          user = existing.rows[0];
        }
      }
      if (!user) {
        const result = await db.query('INSERT INTO users (room_id, name) VALUES ($1, $2) RETURNING *', [roomId, userName]);
        user = result.rows[0];
      }
      socket.join(roomId);
      socket.userId = user.id;
      socket.roomId = roomId;

      // Send current state
      const users = await getRoomUsers(roomId);
      const votes = await getRoomVotes(roomId);
      socket.emit('joined', { userId: user.id, users, votes });

      // Notify others
      socket.to(roomId).emit('user-joined', { userId: user.id, name: user.name });
    } catch (err) {
      console.error(err);
      socket.emit('error', 'Failed to join room');
    }
  });

  socket.on('vote', async ({ vote }) => {
    const { roomId, userId } = socket;
    if (!roomId || !userId) return;
    try {
      await db.query('INSERT INTO votes (room_id, user_id, vote) VALUES ($1, $2, $3) ON CONFLICT (room_id, user_id) DO UPDATE SET vote = $3, updated_at = NOW()', [roomId, userId, vote]);
      io.to(roomId).emit('user-voted', { userId });
    } catch (err) {
      console.error(err);
    }
  });

  socket.on('reveal', async () => {
    const { roomId } = socket;
    if (!roomId) return;
    try {
      await db.query('UPDATE votes SET revealed = true WHERE room_id = $1', [roomId]);
      const votes = await getRoomVotes(roomId);
      const stats = calculateStats(votes);
      io.to(roomId).emit('revealed', { votes, stats });
    } catch (err) {
      console.error(err);
    }
  });

  socket.on('change-vote', async ({ vote }) => {
    const { roomId, userId } = socket;
    if (!roomId || !userId) return;
    try {
      await db.query('UPDATE votes SET vote = $1, updated_at = NOW() WHERE room_id = $2 AND user_id = $3', [vote, roomId, userId]);
      const votes = await getRoomVotes(roomId);
      const stats = calculateStats(votes);
      io.to(roomId).emit('vote-changed', { userId, votes, stats });
    } catch (err) {
      console.error(err);
    }
  });

  socket.on('disconnect', () => {
    // Optional: handle disconnect
  });
});

async function getRoomUsers(roomId) {
  const result = await db.query('SELECT id, name FROM users WHERE room_id = $1', [roomId]);
  return result.rows;
}

async function getRoomVotes(roomId) {
  const result = await db.query('SELECT user_id, vote, revealed FROM votes WHERE room_id = $1', [roomId]);
  return result.rows;
}

function calculateStats(votes) {
  const revealedVotes = votes.filter(v => v.revealed && v.vote !== null).map(v => v.vote);
  if (revealedVotes.length === 0) return { average: 0, stdDev: 0, outliers: [] };

  const avg = revealedVotes.reduce((a, b) => a + b) / revealedVotes.length;
  const variance = revealedVotes.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / revealedVotes.length;
  const stdDev = Math.sqrt(variance);

  const outliers = revealedVotes.filter(v => Math.abs(v - avg) > 2 * stdDev);

  return { average: avg.toFixed(2), stdDev: stdDev.toFixed(2), outliers };
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
