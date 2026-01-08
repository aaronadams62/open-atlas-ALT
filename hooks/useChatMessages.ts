import { useState, useEffect, useRef } from 'react';
import type { Message } from '../types';

export const useChatMessages = () => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isUserScrolled, setIsUserScrolled] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);

    // Check if user is scrolled to bottom
    const isAtBottom = () => {
        if (!messagesContainerRef.current) return true;
        const container = messagesContainerRef.current;
        const threshold = 100; // pixels from bottom
        return container.scrollHeight - container.scrollTop - container.clientHeight < threshold;
    };

    // Handle scroll detection
    const handleScroll = () => {
        setIsUserScrolled(!isAtBottom());
    };

    // Auto-scroll to bottom when messages change (unless user scrolled up)
    useEffect(() => {
        if (!isUserScrolled) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isUserScrolled]);

    // Attach scroll listener
    useEffect(() => {
        const container = messagesContainerRef.current;
        if (container) {
            container.addEventListener('scroll', handleScroll);
            return () => container.removeEventListener('scroll', handleScroll);
        }
    }, []);

    return {
        messages,
        setMessages,
        isLoading,
        setIsLoading,
        isUserScrolled,
        setIsUserScrolled,
        messagesEndRef,
        messagesContainerRef
    };
};
