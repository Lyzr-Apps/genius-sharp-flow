'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Plus, Send, Trash2, Search, MoreHorizontal } from 'lucide-react'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

interface Conversation {
  id: string
  title: string
  messages: Message[]
  createdAt: Date
  updatedAt: Date
}

const SUGGESTED_PROMPTS = [
  'What can you help me with?',
  'Tell me about yourself',
  'How does this chatbot work?',
  'What are some interesting topics to discuss?',
]

export default function HomePage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [mounted, setMounted] = useState(false)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Initialize from localStorage
  useEffect(() => {
    setMounted(true)
    const saved = localStorage.getItem('conversations')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        const hydrated = parsed.map((conv: any) => ({
          ...conv,
          createdAt: new Date(conv.createdAt),
          updatedAt: new Date(conv.updatedAt),
          messages: conv.messages.map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp),
          })),
        }))
        setConversations(hydrated)
        if (hydrated.length > 0) {
          setCurrentConversationId(hydrated[0].id)
        }
      } catch (e) {
        console.error('Failed to load conversations:', e)
      }
    }
  }, [])

  // Save to localStorage whenever conversations change
  useEffect(() => {
    if (mounted) {
      localStorage.setItem('conversations', JSON.stringify(conversations))
    }
  }, [conversations, mounted])

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [currentConversationId, conversations])

  const currentConversation = conversations.find(c => c.id === currentConversationId)
  const filteredConversations = conversations.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.messages.some(m => m.content.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  const createNewConversation = () => {
    const newConv: Conversation = {
      id: Date.now().toString(),
      title: 'New Conversation',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    setConversations([newConv, ...conversations])
    setCurrentConversationId(newConv.id)
    setSearchQuery('')
  }

  const deleteConversation = (id: string) => {
    const filtered = conversations.filter(c => c.id !== id)
    setConversations(filtered)
    if (currentConversationId === id) {
      setCurrentConversationId(filtered[0]?.id || null)
    }
  }

  const updateConversationTitle = (id: string, firstMessage: string) => {
    setConversations(conversations.map(c =>
      c.id === id
        ? { ...c, title: firstMessage.slice(0, 50) + (firstMessage.length > 50 ? '...' : '') }
        : c
    ))
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!inputValue.trim()) return
    if (!currentConversation) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date(),
    }

    // Update title on first message
    if (currentConversation.messages.length === 0) {
      updateConversationTitle(currentConversation.id, inputValue)
    }

    // Add user message
    setConversations(
      conversations.map(c =>
        c.id === currentConversationId
          ? {
              ...c,
              messages: [...c.messages, userMessage],
              updatedAt: new Date(),
            }
          : c
      )
    )

    setInputValue('')
    setIsLoading(true)

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputValue,
          agent_id: '6932a961e6ce9b78c38940d2',
        }),
      })

      const data = await response.json()

      // Extract the assistant response with multiple fallbacks
      let assistantContent = 'Sorry, I could not generate a response at this time.'

      if (data.success) {
        assistantContent =
          data.response?.result ||
          data.response?.response ||
          data.response?.message ||
          (typeof data.response === 'string' ? data.response : null) ||
          data.raw_response ||
          'Sorry, I could not generate a response at this time.'
      } else if (data.raw_response) {
        assistantContent = data.raw_response
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: assistantContent,
        timestamp: new Date(),
      }

      setConversations(
        conversations.map(c =>
          c.id === currentConversationId
            ? {
                ...c,
                messages: [...c.messages, assistantMessage],
                updatedAt: new Date(),
              }
            : c
        )
      )
    } catch (error) {
      console.error('Error sending message:', error)

      const errorMessage: Message = {
        id: (Date.now() + 2).toString(),
        role: 'assistant',
        content: 'An error occurred while processing your message. Please try again.',
        timestamp: new Date(),
      }

      setConversations(
        conversations.map(c =>
          c.id === currentConversationId
            ? {
                ...c,
                messages: [...c.messages, errorMessage],
                updatedAt: new Date(),
              }
            : c
        )
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleSuggestedPrompt = (prompt: string) => {
    setInputValue(prompt)
  }

  if (!mounted) {
    return null
  }

  return (
    <div className="flex h-screen bg-white">
      {/* Sidebar */}
      <div className="w-80 border-r border-gray-200 bg-white flex flex-col">
        {/* Sidebar Header */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
              <span className="text-white font-bold text-sm">KB</span>
            </div>
            <h1 className="font-semibold text-gray-900">Knowledge Hub</h1>
          </div>
          <Button onClick={createNewConversation} className="w-full gap-2 bg-blue-600 hover:bg-blue-700">
            <Plus size={16} />
            New Chat
          </Button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-gray-200">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-3 text-gray-400" />
            <Input
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10 h-9 text-sm"
            />
          </div>
        </div>

        {/* Conversations List */}
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-2">
            {filteredConversations.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-sm">
                {searchQuery ? 'No conversations found' : 'No conversations yet. Start a new chat!'}
              </div>
            ) : (
              filteredConversations.map(conv => (
                <div
                  key={conv.id}
                  onClick={() => setCurrentConversationId(conv.id)}
                  className={`p-3 rounded-lg cursor-pointer transition-colors group ${
                    currentConversationId === conv.id
                      ? 'bg-blue-50 border border-blue-200'
                      : 'hover:bg-gray-50 border border-transparent'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-medium text-sm text-gray-900 truncate flex-1">{conv.title}</h3>
                    <button
                      onClick={e => {
                        e.stopPropagation()
                        deleteConversation(conv.id)
                      }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-red-50 rounded"
                    >
                      <Trash2 size={14} className="text-red-600" />
                    </button>
                  </div>
                  <p className="text-xs text-gray-500">
                    {conv.messages.length} message{conv.messages.length !== 1 ? 's' : ''}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {conv.updatedAt.toLocaleDateString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-white">
        {/* Chat Header */}
        {currentConversation && (
          <div className="h-14 border-b border-gray-200 flex items-center justify-between px-6 bg-gray-50">
            <h2 className="font-semibold text-gray-900">{currentConversation.title}</h2>
            <button className="p-2 hover:bg-gray-200 rounded-lg">
              <MoreHorizontal size={18} className="text-gray-600" />
            </button>
          </div>
        )}

        {/* Messages Area */}
        <ScrollArea className="flex-1 overflow-hidden">
          <div className="p-6 space-y-4 max-w-4xl mx-auto">
            {!currentConversation ? (
              <div className="text-center py-12 text-gray-500">Select a conversation or create a new one</div>
            ) : currentConversation.messages.length === 0 ? (
              <div className="text-center py-12">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Start a conversation</h3>
                <p className="text-gray-600 mb-6">Try one of these prompts or ask your own question</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {SUGGESTED_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSuggestedPrompt(prompt)}
                      className="px-4 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm font-medium transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {currentConversation.messages.map(msg => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-md lg:max-w-xl px-4 py-3 rounded-lg ${
                        msg.role === 'user'
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-900'
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                      <p
                        className={`text-xs mt-1 ${
                          msg.role === 'user' ? 'text-blue-100' : 'text-gray-500'
                        }`}
                      >
                        {msg.timestamp.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-gray-100 text-gray-900 px-4 py-3 rounded-lg">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"></div>
                        <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>
        </ScrollArea>

        {/* Message Input */}
        {currentConversation && (
          <div className="border-t border-gray-200 bg-white p-4">
            <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto">
              <div className="flex gap-3">
                <Textarea
                  value={inputValue}
                  onChange={e => setInputValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSendMessage(e as any)
                    }
                  }}
                  placeholder="Type your message... (Shift+Enter for new line)"
                  className="min-h-12 resize-none text-sm"
                  disabled={isLoading}
                />
                <Button
                  type="submit"
                  disabled={isLoading || !inputValue.trim()}
                  className="bg-blue-600 hover:bg-blue-700 self-end"
                >
                  <Send size={18} />
                </Button>
              </div>
              {inputValue.length > 0 && (
                <div className="text-xs text-gray-500 mt-2">
                  {inputValue.length}/500 characters
                </div>
              )}
            </form>
          </div>
        )}

        {/* No Conversation Selected */}
        {!currentConversation && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">Welcome to Knowledge Hub</h2>
              <p className="text-gray-600 mb-6">Create a new chat or select a conversation to begin</p>
              <Button onClick={createNewConversation} className="gap-2 bg-blue-600 hover:bg-blue-700">
                <Plus size={16} />
                Start New Chat
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
