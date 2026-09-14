import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './LearningApp.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import '@fontsource-variable/archivo/wght.css'
import '@fontsource-variable/alegreya/wght.css'
import '@fontsource-variable/alegreya/wght-italic.css'

createRoot(document.getElementById('root')).render(
	<StrictMode>
		<ErrorBoundary><App /></ErrorBoundary>
	</StrictMode>,
)
