import { createRoot } from 'react-dom/client'
import Catalog from './Catalog'
import './style.css'

createRoot(document.getElementById('root')).render(
  <>
    <header>
      <div className="brand">
        <img src="/book.svg" alt="" width="26" height="26" />
        Книжная полка
      </div>
    </header>
    <main>
      <Catalog />
    </main>
  </>,
)
