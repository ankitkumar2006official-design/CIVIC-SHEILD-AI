import React, { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { Button } from './ui/Button';
import { useDemo } from '../context/DemoContext';

const QUICK_PROMPTS = [
  "Summarise today's reported incidents.",
  'Which incidents are awaiting verification?',
  'Which areas have the highest number of reports?',
  'How many volunteer assignments are pending?',
];

export const AiAssistantDrawer = ({ open, onClose }) => {
  const { includeDemo } = useDemo();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Ask me about live CivicShield AI data. Every answer is grounded strictly in MongoDB records — I never invent statistics.',
      provider: 'system',
    },
  ]);

  if (!open) return null;

  const ask = async (promptText) => {
    const q = (promptText || question).trim();
    if (!q) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    setLoading(true);

    try {
      const { data } = await api.post('/ai/assistant', { question: q, includeDemo });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.answer,
          provider: data.provider,
          model: data.model,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Could not query AI assistant: ${getErrorMessage(err)}`,
          provider: 'error',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-[1060] w-full max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col">
      <div className="px-4 py-4 bg-navy-800 text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-600/30 border border-teal-400/40 flex items-center justify-center">
            <Bot className="w-4 h-4 text-teal-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold">AI Command Assistant</h3>
            <p className="text-[11px] text-navy-200">
              Grounded in live MongoDB ({includeDemo ? 'incl. demo' : 'real only'})
            </p>
          </div>
        </div>
        <button onClick={onClose} className="text-navy-200 hover:text-white p-1" aria-label="Close assistant">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => ask(p)}
            disabled={loading}
            className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-slate-200 text-navy-700 hover:border-teal-400 hover:text-teal-700 transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-navy-800 text-white'
                  : m.provider === 'error'
                  ? 'bg-emergency-50 text-emergency-700 border border-emergency-200'
                  : 'bg-slate-100 text-navy-800 border border-slate-200'
              }`}
            >
              {m.text}
            </div>
            {m.role === 'assistant' && m.provider && m.provider !== 'system' && m.provider !== 'error' && (
              <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-400">
                <Sparkles className="w-2.5 h-2.5" />
                {m.provider === 'groq' ? `Groq (${m.model})` : 'DB-grounded fallback'}
              </span>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-500 animate-pulse">
            Querying live records and generating summary…
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
        className="p-3 border-t border-slate-200 bg-white flex gap-2"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about today's incidents, areas, volunteers…"
          className="flex-1 text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
        <Button type="submit" variant="teal" loading={loading} disabled={!question.trim()}>
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
};
