window.db = supabase.createClient(CONFIG.url, CONFIG.key);
window.el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text ?? ''; if (cls) e.className = cls; return e; };
