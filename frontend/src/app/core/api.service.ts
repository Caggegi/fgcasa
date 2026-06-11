import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  House, Chore, Shift, SwapRequest, AppNotification, Reminder,
  ChatMessage, Expense, Balance, Poll, AdHocTask
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  // Casa
  createHouse(name: string) { return this.http.post<House>('/api/house/create', { name }); }
  joinHouse(code: string) { return this.http.post<House>('/api/house/join', { code }); }
  getHouse() { return this.http.get<House>('/api/house'); }
  leaveHouse() { return this.http.post('/api/house/leave', {}); }

  // Lavori
  getChores() { return this.http.get<Chore[]>('/api/chores'); }
  createChore(body: object) { return this.http.post<Chore>('/api/chores', body); }
  deleteChore(id: number) { return this.http.delete(`/api/chores/${id}`); }

  // Turni
  calendar(from: string, to: string, choreId?: number) {
    let url = `/api/shifts/calendar?date_from=${from}&date_to=${to}`;
    if (choreId) url += `&chore_id=${choreId}`;
    return this.http.get<Shift[]>(url);
  }
  myShifts() { return this.http.get<Shift[]>('/api/shifts/mine'); }
  markDone(assignmentId: number) {
    return this.http.post(`/api/shifts/assignments/${assignmentId}/done`, {});
  }
  remind(assignmentId: number) {
    return this.http.post(`/api/shifts/assignments/${assignmentId}/remind`, {});
  }

  // Scambi
  requestSwap(assignmentId: number) {
    return this.http.post<SwapRequest>(`/api/shifts/assignments/${assignmentId}/swap`, {});
  }
  swaps() { return this.http.get<SwapRequest[]>('/api/shifts/swaps'); }
  acceptSwap(id: number) { return this.http.post<SwapRequest>(`/api/shifts/swaps/${id}/accept`, {}); }
  declineSwap(id: number) { return this.http.post<SwapRequest>(`/api/shifts/swaps/${id}/decline`, {}); }

  // Notifiche
  notifications() { return this.http.get<AppNotification[]>('/api/notifications'); }
  unreadCount() { return this.http.get<{ count: number }>('/api/notifications/unread-count'); }
  readAll() { return this.http.post('/api/notifications/read-all', {}); }
  readOne(id: number) { return this.http.post(`/api/notifications/${id}/read`, {}); }

  // Promemoria
  reminders() { return this.http.get<Reminder[]>('/api/reminders'); }
  createReminder(body: object) { return this.http.post<Reminder>('/api/reminders', body); }
  updateReminder(id: number, body: object) { return this.http.put<Reminder>(`/api/reminders/${id}`, body); }
  deleteReminder(id: number) { return this.http.delete(`/api/reminders/${id}`); }

  // Chat
  chatMessages(beforeId?: number) {
    let url = '/api/chat/messages';
    if (beforeId) url += `?before_id=${beforeId}`;
    return this.http.get<ChatMessage[]>(url);
  }

  // Sondaggi e attività extra
  polls() { return this.http.get<Poll[]>('/api/polls'); }
  createPoll(body: { question: string; options: string[]; is_task: boolean }) {
    return this.http.post<Poll>('/api/polls', body);
  }
  votePoll(pollId: number, optionId: number) {
    return this.http.post<Poll>(`/api/polls/${pollId}/vote`, { option_id: optionId });
  }
  adhocTasks() { return this.http.get<AdHocTask[]>('/api/polls/adhoc'); }
  adhocDone(id: number) { return this.http.post(`/api/polls/adhoc/${id}/done`, {}); }

  // Media chat
  uploadMedia(file: Blob, filename: string, caption = '') {
    const fd = new FormData();
    fd.append('file', file, filename);
    fd.append('caption', caption);
    return this.http.post<ChatMessage>('/api/chat/upload', fd);
  }

  // Spese
  expenses() { return this.http.get<Expense[]>('/api/expenses'); }
  createExpense(body: object) { return this.http.post<Expense>('/api/expenses', body); }
  payBill(id: number) { return this.http.post<Expense>(`/api/expenses/${id}/pay`, {}); }
  settleSplit(id: number) { return this.http.post(`/api/expenses/splits/${id}/settle`, {}); }
  deleteExpense(id: number) { return this.http.delete(`/api/expenses/${id}`); }
  balances() { return this.http.get<Balance[]>('/api/expenses/balances'); }

  // Push
  pushPublicKey() { return this.http.get<{ publicKey: string }>('/api/push/public-key'); }
  pushSubscribe(sub: object) { return this.http.post('/api/push/subscribe', sub); }
}
