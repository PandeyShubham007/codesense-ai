import { useState, KeyboardEvent, useRef, useEffect } from 'react';
import type { ChatMessage, ChatSource } from '../types';
import { streamChatMessage } from '../api/client';

interface Props {
  sessionId: string;
  repositoryId?: string | null;
}

export function ChatPanel({ sessionId, repositoryId }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingSources, setStreamingSources] = useState<ChatSource[] | undefined>();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const send = async () => {
    const question = input.trim();
    if (!question || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: question }]);
    setLoading(true);
    setStreamingText('');
    setStreamingSources(undefined);

    // Local (non-state) accumulator: React state updates are async and the
    // onDone closure below would otherwise capture a stale value of
    // streamingSources from before onSources ran in this same call.
    let capturedSources: ChatSource[] | undefined;

    try {
      await streamChatMessage(sessionId, question, repositoryId, {
        onSources: (sources) => {
          capturedSources = sources;
          setStreamingSources(sources);
        },
        onToken: (token) => setStreamingText((prev) => prev + token),
        onDone: (fullAnswer) => {
          setMessages((prev) => [...prev, { role: 'assistant', content: fullAnswer, sources: capturedSources }]);
          setStreamingText('');
          setStreamingSources(undefined);
          setLoading(false);
        },
        onError: (error) => {
          setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${error}` }]);
          setStreamingText('');
          setLoading(false);
        },
      });
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${(err as Error).message}` }]);
      setStreamingText('');
      setLoading(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="chat-panel">
      <div className="chat-messages">
        {messages.length === 0 && !loading && (
          <p style={{ color: 'var(--text-dim)', fontSize: 13 }}>
            Ask something about the repo, e.g. "Where is the server started?" or "How does routing work here?"
          </p>
        )}
        {messages.map((m, i) => (
          <div className={`chat-msg ${m.role}`} key={i}>
            <div className="chat-bubble">{m.content}</div>
            {m.sources && m.sources.length > 0 && (
              <div className="chat-sources">
                {m.sources.map((s, j) => (
                  <span className="source-chip" key={j}>
                    {s.filePath}:{s.startLine}-{s.endLine}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="chat-msg assistant">
            {streamingSources && streamingSources.length > 0 && (
              <div className="chat-sources" style={{ marginBottom: 6 }}>
                {streamingSources.map((s, j) => (
                  <span className="source-chip" key={j}>
                    {s.filePath}:{s.startLine}-{s.endLine}
                  </span>
                ))}
              </div>
            )}
            <div className="chat-bubble">
              {streamingText || <span className="spinner" />}
              {streamingText && <span className="stream-cursor">▍</span>}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-row">
        <textarea
          rows={2}
          placeholder="Ask the codebase…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button className="primary" onClick={send} disabled={loading}>Send</button>
      </div>
    </div>
  );
}
