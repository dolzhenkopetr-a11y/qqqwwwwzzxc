import { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { Send, LogOut, MessageCircle, Users } from 'lucide-react';

interface Message {
  id: string;
  username: string;
  text: string;
  timestamp: number;
}

interface SystemEvent {
  username: string;
  timestamp: number;
}

const API_URL = import.meta.env.VITE_API_URL || '';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

export default function ChatPage() {
  const { username, token, logout } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [events, setEvents] = useState<SystemEvent[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Load message history
  useEffect(() => {
    fetch(`${API_URL}/api/messages`)
      .then(res => res.json())
      .then(data => setMessages(data))
      .catch(console.error);
  }, []);

  // Connect to Socket.IO
  useEffect(() => {
    if (!token) return;

    const newSocket = io(SOCKET_URL || undefined, {
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
      newSocket.emit('authenticate', token);
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    newSocket.on('new_message', (message: Message) => {
      setMessages(prev => [...prev, message]);
    });

    newSocket.on('user_joined', (event: SystemEvent) => {
      setEvents(prev => [...prev.slice(-20), event]);
    });

    newSocket.on('user_left', (event: SystemEvent) => {
      setEvents(prev => [...prev.slice(-20), event]);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [token]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, events]);

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !socket) return;

    socket.emit('send_message', { text: inputText.trim() });
    setInputText('');
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  };

  const getAvatarColor = (name: string) => {
    const colors = [
      'bg-purple-500', 'bg-blue-500', 'bg-green-500', 'bg-pink-500',
      'bg-indigo-500', 'bg-teal-500', 'bg-orange-500', 'bg-cyan-500',
      'bg-rose-500', 'bg-emerald-500'
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  return (
    <div className="h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-slate-800/80 backdrop-blur-xl border-b border-slate-700/50 px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center">
            <MessageCircle className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="text-white font-semibold text-lg">Общий чат</h1>
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`} />
              <span className="text-xs text-slate-400">
                {isConnected ? 'Подключено' : 'Переподключение...'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-700/50 rounded-lg px-3 py-1.5">
            <Users className="w-4 h-4 text-slate-400" />
            <span className="text-sm text-slate-300 font-medium">{username}</span>
          </div>
          <button
            onClick={logout}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-700/50 rounded-lg transition-all"
            title="Выйти"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Messages */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <MessageCircle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-500">Сообщений пока нет. Напишите первым!</p>
            </div>
          </div>
        )}

        {messages.map((msg, idx) => {
          const isOwn = msg.username === username;
          const showAvatar = idx === 0 || messages[idx - 1].username !== msg.username || 
            (msg.timestamp - messages[idx - 1].timestamp > 60000);

          return (
            <div key={msg.id} className={`flex gap-3 ${isOwn ? 'flex-row-reverse' : ''} ${showAvatar ? 'mt-4' : 'mt-0.5'}`}>
              {showAvatar ? (
                <div className={`w-9 h-9 rounded-full ${getAvatarColor(msg.username)} flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-lg`}>
                  {msg.username[0].toUpperCase()}
                </div>
              ) : (
                <div className="w-9 shrink-0" />
              )}
              <div className={`max-w-[70%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
                {showAvatar && (
                  <span className={`text-xs text-slate-500 mb-1 ${isOwn ? 'text-right self-end' : ''}`}>
                    {msg.username}
                  </span>
                )}
                <div className={`px-4 py-2.5 rounded-2xl ${
                  isOwn 
                    ? 'bg-purple-600 text-white rounded-br-md' 
                    : 'bg-slate-700/70 text-slate-100 rounded-bl-md'
                }`}>
                  <p className="text-sm whitespace-pre-wrap break-words">{msg.text}</p>
                </div>
                {showAvatar && (
                  <span className="text-[10px] text-slate-600 mt-1">{formatTime(msg.timestamp)}</span>
                )}
              </div>
            </div>
          );
        })}

        {/* System events */}
        {events.slice(-3).map((event, idx) => (
          <div key={`event-${event.timestamp}-${idx}`} className="text-center py-2">
            <span className="text-xs text-slate-500 bg-slate-800/50 px-3 py-1 rounded-full">
              {event.username} присоединился к чату
            </span>
          </div>
        ))}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-slate-800/80 backdrop-blur-xl border-t border-slate-700/50 px-4 py-3 shrink-0">
        <form onSubmit={sendMessage} className="flex gap-3 items-end">
          <div className="flex-1 relative">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(e);
                }
              }}
              placeholder="Напишите сообщение..."
              className="w-full px-4 py-3 bg-slate-900/50 border border-slate-600/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all resize-none text-sm"
              rows={1}
              maxLength={2000}
              disabled={!isConnected}
            />
          </div>
          <button
            type="submit"
            disabled={!inputText.trim() || !isConnected}
            className="p-3 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl transition-all shadow-lg shadow-purple-500/20 disabled:shadow-none shrink-0"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
        <p className="text-[10px] text-slate-600 mt-2 text-center">
          Enter — отправить • Shift+Enter — новая строка
        </p>
      </div>
    </div>
  );
}
