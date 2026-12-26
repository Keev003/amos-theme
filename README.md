# AMOS

**From the block to the boardroom.**

AMOS is a unisex clothing brand from Oslo, Norway. It's built for people who move between worlds: the neighbourhood, the family table and the late nights in the city, and also the meeting room, the dinners and the moments that matter. AMOS is made to be worn in every room, so you never have to change who you are to fit in.

This repository holds the Shopify theme behind [amosclothing.com](https://amosclothing.com).

## About me

I'm the founder of AMOS. I have a bachelor's degree in software engineering, and I design and build the brand's online store myself. This repository is where the code behind it lives.

Connect with me on [LinkedIn](https://www.linkedin.com/in/kevin-evensen-094a21383).

## The theme

The site is a Shopify theme built on Dawn, Shopify's open-source starter theme, and heavily reworked around the AMOS identity.

- **Two worlds, one switch.** The site has two modes that match the two sides of the brand: *Boardroom* is cream with green text, and *Block* is green with cream text. One switch recolours the whole site, with a full-screen wipe, and remembers the choice. Shop pages open the matching collection.
- **Design vote.** Visitors can vote on which Block design gets made next, using Shopify's own customer form. Only an email is collected, nothing is sent to third parties, and no vote counts are shown publicly.
- **Editorial layout.** Large type in Inter Tight and Instrument Serif, a custom menu, product pages with a gallery and a sticky buy panel, and a rebuilt Our story page.
- **Palette.** Cream `#FFFCF6`, green `#104B3B`, burnt orange `#B4521E` and light orange `#E08A57`.

## Structure

| Folder | What's in it |
| --- | --- |
| `layout/` | The page frame every page is built in |
| `templates/` | Which sections make up each type of page |
| `sections/` | The building blocks of each page (the `amos-*` files are custom) |
| `snippets/` | Small reusable pieces |
| `assets/` | CSS, JavaScript and icons (`amos-*` files are custom) |
| `config/` | Theme settings |
| `locales/` | Text in each language |

## Working on it

The theme is synced with Shopify using [Shopify CLI](https://shopify.dev/docs/storefronts/themes/tools/cli):

```bash
shopify theme pull   # download the latest from Shopify
shopify theme push   # upload changes to an unpublished theme
```

## Follow

- Shop: [amosclothing.com](https://amosclothing.com)
- Instagram: [@amosclothing.osl](https://www.instagram.com/amosclothing.osl)
- LinkedIn (founder): [linkedin.com/in/kevin-evensen-094a21383](https://www.linkedin.com/in/kevin-evensen-094a21383)

---

© AMOS. All rights reserved. This code is public so you can see how the store is built. It isn't licensed for reuse.
