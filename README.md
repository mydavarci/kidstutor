# Kids Tutor - Interactive Code Learning Platform

An interactive coding tutorial platform built with React, TypeScript, and Sandpack.

## Recent Improvements - Error Logging Fix

### Problem
The original implementation had issues with error logging in the IDE component:
- Poor error object parsing - complex error objects weren't properly extracted
- Missing stack trace formatting - stack traces were shown raw or not at all
- Incomplete error capture - some Sandpack errors weren't being caught
- No distinction between error types - runtime, syntax, and console errors all looked the same
- Duplicate error messages cluttering the console

### Solution

#### Ide.tsx Improvements

1. **Better Error Formatting** (`src/components/Ide.tsx:27-54`)
   - Created dedicated `formatErrorData()` function
   - Properly extracts stack traces and formats them (first 5 lines)
   - Handles Error objects with name, message, and stack properties
   - Gracefully handles circular objects

2. **Improved Log Processing** (`src/components/Ide.tsx:56-78`)
   - Created `formatLogData()` function to route different log types
   - Differentiates between error, warn, info, and regular logs
   - Applies appropriate formatting based on log type

3. **Enhanced Error Detection** (`src/components/Ide.tsx:90-134`)
   - Added icons for different log types (⚠️ for warnings, ℹ️ for info)
   - Tracks previous errors to prevent consecutive duplicates
   - Resets error tracking when non-error logs appear

4. **Better Runtime Error Handling** (`src/components/Ide.tsx:136-165`)
   - Extracts line and column information from errors
   - Includes file path in error messages
   - Parses and formats stack traces (shows first 5 lines)
   - Prevents duplicate error reporting

#### App.tsx Improvements

1. **Cleaner Error Display** (`src/App.tsx:118-135`)
   - Removes duplicate "Error:" prefixes
   - Adds error icon (❌) for visual distinction
   - Uses ref to track last error and prevent duplicates
   - Proper cleanup on console clear

2. **Better State Management**
   - Resets error tracking ref when console is cleared
   - Ensures errors from different runs don't interfere

## Key Features

- **Sandpack Integration**: Browser-based code editor with live preview
- **Multi-language Support**: English, Turkish, and Italian
- **Goal Tracking**: Real-time validation of coding challenges
- **AI Assistance**: Hints and feedback powered by Gemini API
- **Progress Tracking**: Saves user progress in localStorage
- **XP System**: Rewards for completing challenges

## Tech Stack

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Sandpack (CodeSandbox)
- Google Gemini API

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
kidstutor/
├── src/
│   ├── components/
│   │   ├── Ide.tsx              # IDE component with Sandpack integration
│   │   ├── ConsoleOutput.tsx    # Console display component
│   │   ├── TopicSelector.tsx    # Topic selection UI
│   │   ├── ChallengeView.tsx    # Challenge display
│   │   ├── Feedback.tsx         # AI feedback interface
│   │   ├── Header.tsx           # App header
│   │   ├── GoalTracker.tsx      # Goal progress tracker
│   │   └── ...                  # Other components
│   ├── services/
│   │   └── geminiService.ts     # AI service integration
│   ├── types.ts                 # TypeScript type definitions
│   ├── constants.ts             # App constants
│   ├── translations.tsx         # i18n translations
│   ├── App.tsx                  # Main app component
│   ├── main.tsx                 # React entry point
│   └── index.css                # Global styles
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## Error Handling Flow

1. **Code Execution** → Sandpack runs user code
2. **Console Capture** → `useSandpackConsole` hook captures all logs
3. **Error Detection** → IdeBridge identifies errors via log method and sandpack.error
4. **Formatting** → Errors are parsed and formatted with stack traces
5. **Display** → ConsoleOutput component shows formatted errors with icons

## Contributing

This is a learning platform project. Contributions are welcome!

## License

MIT
