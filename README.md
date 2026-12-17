<p align="center">
  <img src="docs/unilib/unilib.gif" width="100%" alt="UniLib — University Library · المكتبة الجامعية">
</p>

<p align="center">
  <a href="README.ar.md"><strong>اقرأ بالعربية</strong></a> &nbsp; · &nbsp;
  <a href="#try-unilib">Try UniLib</a> &nbsp; · &nbsp;
  <a href="#under-the-hood">Under the hood</a>
</p>

**UniLib** is a bilingual library prototype built by nine students at Umm Al-Qura University. Inspired by the university’s e-library, it connects two sides of the same loan. Students find books and request copies. Library staff review requests, track due dates and record returns.

## One copy of *Principles of Physics*

Ahmed finds the last available copy. As soon as he requests it, UniLib holds it for him. The **14-day loan** starts when the librarian approves the request. Once the librarian records the return, the next student can borrow the book.

![Ahmed requests the last copy, a librarian approves it and records its return.](docs/unilib/borrowing.gif)

### At the library desk

The dashboard puts pending requests and overdue loans beside recent activity. Staff can open a filtered list from the totals, register borrowers and update the catalog. UniLib also blocks deletion of a book while a request or loan is active.

![UniLib’s Arabic dashboard with two pending requests, two overdue loans and a list of recent activity.](docs/unilib/dashboard.png)

## Try UniLib

Download or clone the repository, then open **`index.html`** in a modern browser. Keep the project folders together. Switch between English and العربية from the top bar.

| Demo account | Username | Password |
| --- | --- | --- |
| Ahmed Ali · Student | `s441001` | `1234` |
| Sara Hassan · Student | `s441002` | `1234` |
| Library administrator | `admin` | `admin123` |

**Replay the demo in one browser tab**

1. Sign in as Ahmed. Search for `Physics`, select **Borrow** and check **My loans**.
2. Sign out, then sign in as the administrator. Open **Loans**, find Ahmed’s request and select **Approve**.
3. Check the due date, then select **Mark returned**. Sign back in as Ahmed to see the updated status.

To start over, sign out and choose **Reset demo data**. This discards changes to the local demo.

## Under the hood

UniLib runs in the browser with **HTML, CSS and vanilla JavaScript**. Library records stay in `localStorage` and the current sign-in stays in `sessionStorage`. The demo accounts are fictional. There is no university sign-in or shared server database.

- **Catalog** — Search by title or author and filter by subject. **Read** opens a digital copy when a reading link is attached.
- **Source** — [Application logic](js/app.js) · [Sample books and accounts](js/data.js) · [Styles](css/style.css)
- **Tests** — Open [`tests.html`](tests.html) locally to run the browser checks for sign-in, catalog changes, loan handling and demo reset.

## Project contributors

| No. | GitHub account |
| :---: | --- |
| 1 | [@ImMXP](https://github.com/ImMXP) |
| 2 | [@Ammar-Alomayri](https://github.com/Ammar-Alomayri) |
| 3 | [@asamhh283-debug](https://github.com/asamhh283-debug) |
| 4 | [@brwkhan0](https://github.com/brwkhan0) |
| 5 | [@Muath-Alharbi](https://github.com/Muath-Alharbi) |
| 6 | [@muath103](https://github.com/muath103) |
| 7 | [@rayanRRB](https://github.com/rayanRRB) |
| 8 | [@WAS77WAS](https://github.com/WAS77WAS) |
| 9 | [@YosefArsr](https://github.com/YosefArsr) |
