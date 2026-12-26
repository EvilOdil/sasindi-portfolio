import { api } from './server.mjs'
// the editor works in `npm run dev` too
const editor = { name: 'editor', configureServer(s) { s.middlewares.use(async (req, res, next) => { if (/^\/admin\/?$/.test(req.url)) req.url = '/admin.html'; try { await api(req, res) || next() } catch (e) { next(e) } }) } }
export default { plugins: [editor], build: { rolldownOptions: { input: ['index.html', 'admin.html'] } }, server: { watch: { ignored: ['**/private/**', '**/build/**'] } } }
