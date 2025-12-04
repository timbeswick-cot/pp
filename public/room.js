const socket = io();
const roomId = window.location.pathname.split('/')[2];
const fibNumbers = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89];
let userId = localStorage.getItem('pp-user-id') || null;
let userName = localStorage.getItem('pp-user-name') || null;
let currentVote = null;
let revealed = false;

document.addEventListener('DOMContentLoaded', () => {
  if (!userName) {
    userName = prompt('Enter your name:');
    if (!userName) userName = 'Anonymous';
    localStorage.setItem('pp-user-name', userName);
  }
  if (!userId) {
    userId = generateId();
    localStorage.setItem('pp-user-id', userId);
  }

  // Fetch room name
  fetchRoomName();

  // Create fib buttons
  const fibButtons = document.getElementById('fib-buttons');
  fibNumbers.forEach(num => {
    const btn = document.createElement('button');
    btn.className = 'btn btn-outline-primary';
    btn.textContent = num;
    btn.onclick = () => selectVote(num);
    fibButtons.appendChild(btn);
  });

  // Reveal button
  document.getElementById('reveal-btn').onclick = revealVotes;

  // Join room
  socket.emit('join-room', { roomId, userName, userId });
});

socket.on('joined', ({ userId: uid, users, votes }) => {
  userId = uid;
  localStorage.setItem('pp-user-id', userId);
  updateUsers(users);
  updateVotes(votes);
});

socket.on('user-joined', ({ userId, name }) => {
  addUser({ id: userId, name });
});

socket.on('user-voted', ({ userId }) => {
  markUserVoted(userId);
});

socket.on('revealed', ({ votes, stats }) => {
  revealed = true;
  showResults(votes, stats);
});

socket.on('vote-changed', ({ userId: uid, votes, stats }) => {
  if (uid === userId) {
    // My vote changed
  }
  updateVotes(votes);
  showResults(votes, stats);
});

function fetchRoomName() {
  // Assume room name is not stored, or fetch from DB, but for simplicity, use roomId
  document.getElementById('room-name').textContent = `Room ${roomId}`;
}

function selectVote(vote) {
  currentVote = vote;
  socket.emit(revealed ? 'change-vote' : 'vote', { vote });
  updateButtonStates();
}

function revealVotes() {
  socket.emit('reveal');
}

function updateUsers(users) {
  const list = document.getElementById('users-list');
  list.innerHTML = '';
  users.forEach(user => {
    const li = document.createElement('li');
    li.className = 'list-group-item';
    li.id = `user-${user.id}`;
    li.textContent = user.name;
    list.appendChild(li);
  });
}

function addUser(user) {
  const list = document.getElementById('users-list');
  const li = document.createElement('li');
  li.className = 'list-group-item';
  li.id = `user-${user.id}`;
  li.textContent = user.name;
  list.appendChild(li);
}

function markUserVoted(userId) {
  const li = document.getElementById(`user-${userId}`);
  if (li) li.classList.add('list-group-item-success');
}

function updateVotes(votes) {
  // Reset
  document.querySelectorAll('.list-group-item').forEach(li => li.classList.remove('list-group-item-success'));
  votes.forEach(vote => {
    if (vote.vote !== null) {
      markUserVoted(vote.user_id);
    }
  });
}

function showResults(votes, stats) {
  document.getElementById('results').style.display = 'block';
  const statsDiv = document.getElementById('stats');
  statsDiv.innerHTML = `<p>Average: ${stats.average}</p><p>Std Dev: ${stats.stdDev}</p>`;
  const votesList = document.getElementById('votes-list');
  votesList.innerHTML = '<h6>Votes:</h6>';
  votes.forEach(vote => {
    const p = document.createElement('p');
    p.textContent = `${getUserName(vote.user_id)}: ${vote.revealed ? vote.vote || 'No vote' : 'Voted'}`;
    if (stats.outliers.includes(vote.vote)) {
      p.classList.add('text-danger');
    }
    votesList.appendChild(p);
  });
}

function getUserName(userId) {
  const li = document.getElementById(`user-${userId}`);
  return li ? li.textContent : 'Unknown';
}

function updateButtonStates() {
  const buttons = document.querySelectorAll('#fib-buttons button');
  buttons.forEach((btn, i) => {
    btn.classList.toggle('active', fibNumbers[i] === currentVote);
  });
}

function generateId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toHex();
  });
}

String.prototype.toHex = function() { return this.toString(16); };
