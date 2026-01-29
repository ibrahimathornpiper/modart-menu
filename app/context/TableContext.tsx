import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

interface TableContextType {
    tableId: number | null;
    setTableId: (id: number | null) => void;
    sessionId: string;
}

const TableContext = createContext<TableContextType | undefined>(undefined);

// Generate a unique session ID for anonymous users
function generateSessionId(): string {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substring(2, 15);
}

export function TableProvider({ children }: { children: ReactNode }) {
    const [tableId, setTableIdState] = useState<number | null>(null);
    const [sessionId, setSessionId] = useState<string>('');

    useEffect(() => {
        // Get or create session ID
        let storedSessionId = localStorage.getItem('sessionId');
        if (!storedSessionId) {
            storedSessionId = generateSessionId();
            localStorage.setItem('sessionId', storedSessionId);
        }
        setSessionId(storedSessionId);

        // Check URL for tableId
        const urlParams = new URLSearchParams(window.location.search);
        const urlTableId = urlParams.get('tableId');

        if (urlTableId) {
            const id = parseInt(urlTableId, 10);
            if (!isNaN(id)) {
                setTableIdState(id);
                localStorage.setItem('tableId', id.toString());
            }
        } else {
            // Check localStorage for existing tableId
            const storedTableId = localStorage.getItem('tableId');
            if (storedTableId) {
                setTableIdState(parseInt(storedTableId, 10));
            }
        }
    }, []);

    const setTableId = (id: number | null) => {
        setTableIdState(id);
        if (id !== null) {
            localStorage.setItem('tableId', id.toString());
        } else {
            localStorage.removeItem('tableId');
        }
    };

    return (
        <TableContext.Provider value={{ tableId, setTableId, sessionId }}>
            {children}
        </TableContext.Provider>
    );
}

export function useTable() {
    const context = useContext(TableContext);
    if (context === undefined) {
        throw new Error('useTable must be used within a TableProvider');
    }
    return context;
}
