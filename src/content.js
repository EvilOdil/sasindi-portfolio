/* ============================================================================
   EVERYTHING YOU READ ON THE SITE IS IN  public/content.json
   Change it on the site itself at  /admin , or by hand in that file. What goes in it:

   PHOTOS   Put the file in  public/photos/  and write its name:  photo: 'my-photo.jpg'
            Any shape works, nothing is cropped. About 1200 pixels wide is plenty.

   A VENUE  heading  { title, text }  the plaque at the top that all its cards hang from
                     (the first page has none: its first card is the big welcome)
            cards    the cards under it

   A CARD   side    'left' or 'right' (on phones all cards sit in the middle, swipe between them)
            title   the heading
            Everything else is optional:
            hello   a small line above the title
            portrait 'file' from  public/photos/ , a headshot in a gilt oval, with the hello line beside it
            note    a small gold line under the title
            text    a paragraph, or several: ['First.', 'Second.']
            list    [{ title, when, text }]   a dated list; add  logo: 'file.png'  to show a small medallion,
                    or  sub: [{ title, text }]  for an indented block of details under the line
            tags    ['PyTorch', 'Python']     little pills (their icons are set once, in tagIcons below)
            button  { label, url }            the big red button
            links   [{ label, url }]          underlined links; GitHub, LinkedIn, email and PDF links get their icon
            logo    'file.png' from  public/logos/ , shown on a round medallion by the title
            book    adds the book icon; the fairy opens it

   A BOOK   title   printed on the cover
            pages   as many as you like. Each page can have any of:
                    photo, caption, title, text, links
                    A page with only a photo shows it large.

   In any text:  **bold**  and  [a link](https://example.com)
   To add a card, book or page, copy one that exists and change it. To remove one, delete it.
   (The browser-tab title and search description are the only words elsewhere: index.html.)
   ============================================================================ */
const r = await fetch('/content.json')
if (!r.ok) throw new Error(`content.json: ${r.status}`)
export const { site, tagIcons, venues } = await r.json()
