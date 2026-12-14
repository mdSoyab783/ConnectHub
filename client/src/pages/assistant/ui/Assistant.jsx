import { useState } from "react";
import { apiRequest } from "@/shared/api";
import { Page, Feedback, ErrorMessage } from "@/shared/ui";
import { useResource, useAction } from "@/shared/lib";

export default function Assistant() {
  const status = useResource("/ai/status");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const action = useAction();
  const send = async (e) => {
    e.preventDefault();
    const message = input.trim();
    if (!message) return;
    const result = await action.run(() =>
      apiRequest.post("/ai/chat", { message, history: messages.slice(-12) }),
    );
    if (result) {
      setMessages((prev) => [
        ...prev,
        { role: "user", content: message },
        { role: "assistant", content: result.reply },
      ]);
      setInput("");
    }
  };
  return (
    <Page
      title="ConnectHub AI"
      subtitle="Draft a post, polish your profile, or explore an idea."
    >
      <Feedback resource={status} />
      {status.data && !status.data.configured && (
        <div className="community-card" role="status">
          <h2>One setup step remaining</h2>
          <p>
            ConnectHub AI is not available yet. Please contact the app owner to
            enable it.
          </p>
          <button onClick={status.reload}>Check again</button>
        </div>
      )}
      <div className="community-ai">
        <div
          className="community-ai-messages"
          role="log"
          aria-label="AI conversation"
          aria-live="polite"
        >
          {messages.length === 0 && (
            <p>
              Try “Help me introduce my latest project.” Only the messages you
              send here are shared with OpenAI. This conversation is kept in
              memory for this page session.
            </p>
          )}
          {messages.map((message, index) => (
            <article
              className={`community-ai-message ${message.role}`}
              key={index}
            >
              <strong>
                {message.role === "user" ? "You" : "ConnectHub AI"}
              </strong>
              <p className="community-text">{message.content}</p>
            </article>
          ))}
          {action.busy && <p role="status">Writing a response…</p>}
        </div>
        <ErrorMessage>{action.error}</ErrorMessage>
        <form className="community-form" onSubmit={send}>
          <label>
            Your message
            <textarea
              maxLength={4000}
              required
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="What would you like help with?"
            />
          </label>
          <div className="community-actions">
            <button
              disabled={
                action.busy || !status.data?.configured || !input.trim()
              }
            >
              Send
            </button>
            <button
              type="button"
              className="secondary"
              disabled={action.busy || !messages.length}
              onClick={() => setMessages([])}
            >
              Clear conversation
            </button>
          </div>
        </form>
        <small>
          AI can make mistakes. Up to 30 requests per account per UTC day.
        </small>
      </div>
    </Page>
  );
}
