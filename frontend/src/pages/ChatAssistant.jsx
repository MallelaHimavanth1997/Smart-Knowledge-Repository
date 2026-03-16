import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import ragService from '../services/ragService';
import { toast } from 'react-toastify';
import { 
  FiSend, 
  FiMessageCircle, 
  FiCpu, 
  FiBookOpen,
  FiLoader,
  FiInfo,
  FiExternalLink
} from 'react-icons/fi';
import { Link } from 'react-router-dom';

const ChatAssistant = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const messagesEndRef = useRef(null);

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load suggestions on mount
  useEffect(() => {
    loadSuggestions();
    
    // Add welcome message
    setMessages([
      {
        type: 'assistant',
        content: `Hello${user ? ` ${user.name}` : ''}! 👋\n\nI'm your Knowledge Assistant. I can answer questions based on your knowledge repository. Ask me anything about the content you've stored!`,
        timestamp: new Date()
      }
    ]);
  }, []);

  const loadSuggestions = async () => {
    try {
      const response = await ragService.getSuggestions(5);
      if (response.success) {
        setSuggestions(response.data.suggestions);
      }
    } catch (error) {
      console.error('Error loading suggestions:', error);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    
    if (!inputValue.trim() || loading) return;

    const question = inputValue.trim();
    setInputValue('');

    // Add user message
    const userMessage = {
      type: 'user',
      content: question,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);

    // Show loading
    setLoading(true);

    try {
      // Get answer from RAG service
      const response = await ragService.askQuestion(question, user?._id);

      if (response.success) {
        const { answer, sources, confidence } = response.data;

        // Add assistant message
        const assistantMessage = {
          type: 'assistant',
          content: answer,
          sources: sources || [],
          confidence: confidence,
          timestamp: new Date()
        };

        setMessages(prev => [...prev, assistantMessage]);
      } else {
        throw new Error(response.message || 'Failed to get answer');
      }
    } catch (error) {
      console.error('Error getting answer:', error);
      
      const errorMessage = {
        type: 'assistant',
        content: 'Sorry, I encountered an error while processing your question. Please try again.',
        isError: true,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
      
      toast.error(error.message || 'Failed to get answer');
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setInputValue(suggestion);
  };

  const getConfidenceBadge = (confidence) => {
    const badges = {
      high: { text: 'High Confidence', color: 'bg-green-100 text-green-700' },
      medium: { text: 'Medium Confidence', color: 'bg-yellow-100 text-yellow-700' },
      low: { text: 'Low Confidence', color: 'bg-orange-100 text-orange-700' },
      none: { text: 'No Match', color: 'bg-red-100 text-red-700' }
    };
    return badges[confidence] || badges.low;
  };

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="bg-white border border-gray-200 shadow-md rounded-t-lg p-6 bg-gradient-to-r from-blue-600 to-blue-700 text-white">
        <div className="flex items-center space-x-3">
          <div className="bg-white/20 p-3 rounded-lg">
            <FiCpu size={32} />
          </div>
          <div>
            <h1 className="text-3xl font-bold">AI Knowledge Assistant</h1>
            <p className="text-blue-100 mt-1">
              Ask questions about your knowledge repository - Powered by RAG
            </p>
          </div>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-blue-50 border-l-4 border-blue-600 p-4">
        <div className="flex items-start">
          <FiInfo className="text-blue-600 mt-1 mr-3 flex-shrink-0" size={20} />
          <div className="text-sm text-gray-700">
            <p className="font-semibold">How RAG Works:</p>
            <p className="mt-1">
              This AI assistant retrieves relevant content from YOUR knowledge repository and generates answers 
              based ONLY on that content. It doesn't use external information, ensuring all responses are 
              grounded in your stored knowledge.
            </p>
          </div>
        </div>
      </div>

      {/* Chat Container */}
      <div className="bg-white rounded-b-lg shadow-lg">
        {/* Messages Area */}
        <div className="h-[500px] overflow-y-auto p-6 space-y-4 bg-gray-50">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] ${
                  message.type === 'user'
                    ? 'bg-blue-600 text-white rounded-2xl rounded-tr-sm'
                    : 'bg-white rounded-2xl rounded-tl-sm border border-gray-200'
                } p-4 shadow-sm`}
              >
                {/* Message Header */}
                <div className="flex items-center space-x-2 mb-2">
                  {message.type === 'assistant' ? (
                    <>
                      <FiCpu className="text-blue-600" />
                      <span className="font-semibold text-gray-700 text-sm">AI Assistant</span>
                    </>
                  ) : (
                    <>
                      <FiMessageCircle />
                      <span className="font-semibold text-sm">You</span>
                    </>
                  )}
                </div>

                {/* Message Content */}
                <div className={`${message.type === 'user' ? 'text-white' : 'text-gray-800'} whitespace-pre-wrap`}>
                  {message.content}
                </div>

                {/* Confidence Badge */}
                {message.type === 'assistant' && message.confidence && (
                  <div className="mt-3">
                    <span className={`inline-block text-xs px-3 py-1 rounded-full ${getConfidenceBadge(message.confidence).color}`}>
                      {getConfidenceBadge(message.confidence).text}
                    </span>
                  </div>
                )}

                {/* Sources */}
                {message.type === 'assistant' && message.sources && message.sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-gray-200">
                    <div className="flex items-center space-x-2 mb-2">
                      <FiBookOpen className="text-blue-600" size={16} />
                      <span className="text-sm font-semibold text-gray-700">
                        Sources ({message.sources.length})
                      </span>
                    </div>
                    <div className="space-y-2">
                      {message.sources.map((source, idx) => (
                        <Link
                          key={idx}
                          to={`/knowledge/${source.id}`}
                          className="block text-sm bg-gray-50 p-3 rounded-lg hover:bg-gray-100 transition group"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-medium text-blue-600 group-hover:text-blue-700">
                                {source.title}
                              </p>
                              <p className="text-xs text-gray-600 mt-1">
                                {source.excerpt}
                              </p>
                              <div className="flex items-center space-x-2 mt-2">
                                <span className="text-xs bg-gray-200 px-2 py-1 rounded">
                                  {source.category}
                                </span>
                                {source.tags && source.tags.slice(0, 2).map((tag, i) => (
                                  <span key={i} className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <FiExternalLink className="text-gray-400 ml-2 flex-shrink-0" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Timestamp */}
                <div className={`text-xs mt-2 ${message.type === 'user' ? 'text-blue-100' : 'text-gray-500'}`}>
                  {new Date(message.timestamp).toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))}

          {/* Loading Indicator */}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-white rounded-2xl rounded-tl-sm border border-gray-200 p-4 shadow-sm">
                <div className="flex items-center space-x-2">
                  <FiLoader className="animate-spin text-blue-600" />
                  <span className="text-gray-600">Thinking...</span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggestions */}
        {messages.length <= 1 && suggestions.length > 0 && (
          <div className="px-6 py-3 bg-gray-50 border-t border-gray-200">
            <p className="text-sm text-gray-600 mb-2">💡 Suggested questions:</p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion, index) => (
                <button
                  key={index}
                  onClick={() => handleSuggestionClick(suggestion)}
                  className="text-sm bg-white border border-gray-300 px-3 py-2 rounded-lg hover:bg-blue-50 hover:border-blue-600 transition"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Area */}
        <form onSubmit={handleSendMessage} className="p-6 bg-white border-t border-gray-200">
          <div className="flex space-x-3">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask a question about your knowledge repository..."
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-600"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !inputValue.trim()}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition flex items-center space-x-2"
            >
              {loading ? (
                <FiLoader className="animate-spin" size={20} />
              ) : (
                <>
                  <FiSend />
                  <span>Send</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Press Enter to send • Answers are based only on your knowledge repository
          </p>
        </form>
      </div>
    </div>
  );
};

export default ChatAssistant;
