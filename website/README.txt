Operational Intelligence website

Open index.html in a browser to see the site. To see it exactly as visitors
will, run python3 -m http.server in this folder and open localhost:8000. To put it online, upload
everything in this folder to any web host. There is nothing to install.

Before it goes live
1. request.js      Where call requests are sent. Until you add an address,
                   the form opens an email to contact@toi.company.
2. company.html    Add three portraits and the third partner's name.
                   Put each picture inside its data-picture-slot box, like
                   <img src="images/name.jpg" alt="Name">. Black and white,
                   lit from one side, on a dark background works best.
3. privacy.html    Fill in the parts in [square brackets] and have a
   terms.html      lawyer read both pages.

What is where
*.html             One file per page
motion.css, .js    Movement shared by every page. The page still reads in full
                   if this never loads or a visitor has asked for less motion.
motion             One file of movement per page, plus scenes.js, which holds
                   the scenes used on more than one page
images/scenes      The layers those scenes are built from
vendor             GSAP and Lenis, kept here so nothing loads from elsewhere
site.css, site.js  Shared style and the phone menu, sample payments and form
images, fonts      Everything the pages use. The font is EB Garamond,
                   which is free to use under the SIL Open Font License.
thesis, portfolio  Send visitors from your old addresses to the new pages
404.html           Shown for a missing page. Most hosts pick it up
                   by its name; it expects the site at the top of a domain.
