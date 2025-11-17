import React, { forwardRef, useImperativeHandle, useEffect, useRef } from 'react';
import {
  SandpackProvider,
  SandpackLayout,
  SandpackCodeEditor,
  SandpackPreview,
  useSandpack,
  useSandpackConsole,
  type SandpackFiles,
  type SandpackThemeProp,
} from '@codesandbox/sandpack-react';

type SandpackLog = {
  data: any[];
  method: string; // "log" | "error" | "warn" | "info" | ...
};

// Define the handle for the ref, to be used in App.tsx
export interface IdeHandle {
  getFiles: () => { files: SandpackFiles; activeFile: string; };
  runCode: () => void;
}

interface IdeProps {
  initialFiles: Record<string, { code: string; active?: boolean; hidden?: boolean }>;
  mainTopic: string;
  fontSize: number;
  theme: 'light' | 'dark';
  view: 'split' | 'editor' | 'preview';
  onConsoleMessage: (message: string) => void;
  onConsoleError: (error: string) => void;
  onConsoleClear: () => void;
  onRunEnd: () => void;
}

interface IdeBridgeProps {
  onConsoleMessage: (message: string) => void;
  onConsoleError: (error: string) => void;
  onConsoleClear: () => void;
  onRunEnd: () => void;
}

/**
 * Formats error objects into readable strings
 */
const formatErrorData = (item: any): string => {
  // Handle Error objects with stack traces
  if (item && typeof item === "object") {
    // Check for Error-like objects (has message and/or stack)
    if ("stack" in item || "message" in item) {
      const errorObj = item as { stack?: string; message?: string; name?: string };

      // If we have a stack, parse and format it nicely
      if (errorObj.stack) {
        const stackLines = errorObj.stack.split('\n');
        // Take first line (error message) and first few stack frames
        const relevantStack = stackLines.slice(0, 5).join('\n');
        return relevantStack;
      }

      // If just a message, include error name if available
      if (errorObj.message) {
        const errorName = errorObj.name || 'Error';
        return `${errorName}: ${errorObj.message}`;
      }
    }

    // Try to stringify objects
    try {
      return JSON.stringify(item, null, 2);
    } catch {
      return "[Circular Object]";
    }
  }

  // Handle functions
  if (typeof item === "function") {
    return `[Function: ${item.name || "anonymous"}]`;
  }

  // Convert everything else to string
  return String(item);
};

/**
 * Formats console log data for display
 */
const formatLogData = (log: SandpackLog): string => {
  return log.data
    .map((item: any) => {
      if (log.method === "error" || log.method === "warn") {
        return formatErrorData(item);
      }

      // For regular logs, handle objects and primitives
      if (typeof item === "object" && item !== null) {
        try {
          return JSON.stringify(item, null, 2);
        } catch {
          return "[Circular Object]";
        }
      }

      return String(item);
    })
    .join(" ");
};

const IdeBridgeInner: React.FC<IdeBridgeProps & { forwardedRef: React.ForwardedRef<IdeHandle> }> =
({ onConsoleMessage, onConsoleError, onConsoleClear, onRunEnd, forwardedRef }) => {
    const { sandpack } = useSandpack();
    const { files, activeFile, runSandpack, status, error } = sandpack;

    const { logs, reset } = useSandpackConsole({ clientId: sandpack.clientId });
    const lastLogIndexRef = useRef(0);
    const previousErrorRef = useRef<string | null>(null);

    // 1) Clear console when a new run starts
    useEffect(() => {
      if (status === "running") {
        onConsoleClear();
        reset();
        lastLogIndexRef.current = 0;
        previousErrorRef.current = null;
      }
    }, [status, reset, onConsoleClear]);

    // 2) Stream console logs into your callbacks
    useEffect(() => {
      if (!logs || logs.length === 0) return;

      const startIndex = lastLogIndexRef.current;
      const newLogs = logs.slice(startIndex) as SandpackLog[];
      lastLogIndexRef.current = logs.length;

      for (const log of newLogs) {
        const formattedData = formatLogData(log);

        // Route based on log method
        if (log.method === "error") {
          // Prevent duplicate consecutive errors
          if (formattedData !== previousErrorRef.current) {
            onConsoleError(formattedData);
            previousErrorRef.current = formattedData;
          }
        } else if (log.method === "warn") {
          onConsoleMessage(`⚠️ ${formattedData}`);
        } else if (log.method === "info") {
          onConsoleMessage(`ℹ️ ${formattedData}`);
        } else {
          // Regular console.log
          onConsoleMessage(formattedData);
          previousErrorRef.current = null; // Reset error tracking on non-error logs
        }
      }
    }, [logs, onConsoleMessage, onConsoleError]);

    // 3) Report runtime errors via sandpack.error
    useEffect(() => {
      if (!error) {
        previousErrorRef.current = null;
        return;
      }

      const anyError = error as any;
      let errorMessage = "";

      // Handle different error structures from Sandpack
      if (anyError.message && typeof anyError.message === 'string') {
        errorMessage = anyError.message;

        // Add line information if available
        if (anyError.line && anyError.column) {
          errorMessage += ` (line ${anyError.line}:${anyError.column})`;
        }

        // Add file path if available
        if (anyError.path) {
          errorMessage = `Error in ${anyError.path}:\n${errorMessage}`;
        }
      } else if (anyError.stack && typeof anyError.stack === 'string') {
        // Parse stack trace for better formatting
        const stackLines = anyError.stack.split('\n');
        errorMessage = stackLines.slice(0, 5).join('\n'); // Show first 5 lines
      } else if (typeof anyError === "string") {
        errorMessage = anyError;
      } else {
        errorMessage = "An unknown runtime error occurred.";
      }

      // Only send if different from previous error
      if (errorMessage !== previousErrorRef.current) {
        onConsoleError(errorMessage);
        previousErrorRef.current = errorMessage;
      }
    }, [error, onConsoleError]);

    // 4) Notify when run finishes
    useEffect(() => {
      if (status === "idle") {
        onRunEnd();
      }
    }, [status, onRunEnd]);

    // 5) Expose methods to parent
    useImperativeHandle(forwardedRef, () => ({
      getFiles: () => ({
        files,
        activeFile,
      }),
      runCode: () => {
        runSandpack();
      },
    }));

    return null;
}
IdeBridgeInner.displayName = 'IdeBridgeInner';

const IdeBridge = forwardRef<IdeHandle, IdeBridgeProps>(
  (props, ref) => {
    const { sandpack } = useSandpack();

    if (!sandpack) {
      return null;
    }

    return <IdeBridgeInner {...props} forwardedRef={ref} />;
  }
);
IdeBridge.displayName = "IdeBridge";

// The main IDE component
export const Ide = forwardRef<IdeHandle, IdeProps>(({
  initialFiles,
  mainTopic,
  fontSize,
  theme,
  view,
  onConsoleMessage,
  onConsoleError,
  onConsoleClear,
  onRunEnd
}, ref) => {
  const template = mainTopic.toLowerCase() === 'react' ? 'react' : 'vanilla';

  const options = {
    showNavigator: true,
    showTabs: true,
    showLineNumbers: true,
    editorHeight: '100%',
    previewHeight: '100%',
    visibleFiles: Object.keys(initialFiles).filter(f => !initialFiles[f].hidden),
    activeFile: Object.keys(initialFiles).find(f => initialFiles[f].active)
      || Object.keys(initialFiles).find(f => !initialFiles[f].hidden)
      || Object.keys(initialFiles)[0],
    showErrorOverlay: false, // We handle errors in console
  };

  const customTheme: SandpackThemeProp = {
    colors: {
      surface1: '#0D1117',
      surface2: '#161b22',
      surface3: '#161b22',
      clickable: '#8b949e',
      base: '#c9d1d9',
      disabled: '#484f58',
      hover: '#c9d1d9',
      accent: '#3b82f6',
      error: '#f85149',
      errorSurface: '#401011',
    },
    syntax: {
      plain: '#c9d1d9',
      comment: { color: '#8b949e', fontStyle: 'italic' },
      keyword: '#ff7b72',
      tag: '#7ee787',
      punctuation: '#c9d1d9',
      definition: '#d2a8ff',
      property: '#79c0ff',
      static: '#c9d1d9',
      string: '#a5d6ff',
    },
    font: {
      body: `Inter, sans-serif`,
      mono: `"Fira Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace`,
      size: `${fontSize}px`,
      lineHeight: '22px',
    },
  };

  return (
    <SandpackProvider
      template={template}
      files={initialFiles}
      theme={theme === 'dark' ? customTheme : 'light'}
      options={options}
    >
      <IdeBridge
        ref={ref}
        onConsoleMessage={onConsoleMessage}
        onConsoleError={onConsoleError}
        onConsoleClear={onConsoleClear}
        onRunEnd={onRunEnd}
      />
      <SandpackLayout style={{ height: '100%', border: 'none', background: '#0D1117' }}>
        {view !== 'preview' && (
          <SandpackCodeEditor
            style={{ height: '100%' }}
            showRunButton={false}
            showTabs={true}
          />
        )}
        {view !== 'editor' && (
          <SandpackPreview
            style={{ height: '100%' }}
            showRefreshButton={false}
          />
        )}
      </SandpackLayout>
    </SandpackProvider>
  );
});

Ide.displayName = 'Ide';
