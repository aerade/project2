import { API_BASE_URL } from '../utils/config';

const API_BASE = API_BASE_URL;

export async function createRoom(name, language, isPrivate = false) {
  const ownerId = localStorage.getItem('collabcode_user_id') || '';
  const res = await fetch(`${API_BASE}/api/rooms/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, language, is_private: isPrivate, owner_id: ownerId }),
  });
  return res.json();
}

export async function listRooms() {
  const res = await fetch(`${API_BASE}/api/rooms/`);
  return res.json();
}

export async function getRoom(roomId) {
  const res = await fetch(`${API_BASE}/api/rooms/${roomId}`);
  return res.json();
}

export async function deleteRoom(roomId) {
  const ownerId = localStorage.getItem('collabcode_user_id') || '';
  const res = await fetch(`${API_BASE}/api/rooms/${roomId}?owner_id=${ownerId}`, {
    method: 'DELETE',
  });
  return res.json();
}
