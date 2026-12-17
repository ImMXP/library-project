// Mock data for the Sprint 1 prototype (no real backend yet).
// Loan dates are relative to today so the overdue / due-soon alerts always show in the demo.
// Keep date-only values in UTC so daylight saving changes cannot shorten a loan.
const today = () => new Date().toISOString().slice(0, 10);
function addDays(iso, days) {
  const date = new Date(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
const _day = n => addDays(today(), n);
const DEMO_ACCOUNTS = [
  { username: "admin", password: "admin123", role: "admin", name: "Library Admin" },
  { username: "s441001", password: "1234", role: "borrower", name: "Ahmed Ali", borrowerId: "B1" },
  { username: "s441002", password: "1234", role: "borrower", name: "Sara Hassan", borrowerId: "B2" }
];

const SEED = {
  books: [
    { id: "BK1", title: "Software Engineering", author: "Ian Sommerville", category: "Computer Science", isbn: "978-0133943030", copies: 3 },
    { id: "BK2", title: "Clean Code", author: "Robert C. Martin", category: "Computer Science", isbn: "978-0132350884", copies: 2 },
    { id: "BK3", title: "Database System Concepts", author: "Silberschatz et al.", category: "Computer Science", isbn: "978-0078022159", copies: 2 },
    { id: "BK4", title: "Calculus: Early Transcendentals", author: "James Stewart", category: "Mathematics", isbn: "978-1285741550", copies: 4 },
    { id: "BK5", title: "Principles of Physics", author: "Halliday & Resnick", category: "Physics", isbn: "978-1118230749", copies: 1 },
    { id: "BK6", title: "Introduction to Algorithms", author: "Cormen et al.", category: "Computer Science", isbn: "978-0262033848", copies: 2 },
    { id: "BK7", title: "Organic Chemistry", author: "Paula Bruice", category: "Chemistry", isbn: "978-0134042282", copies: 2 },
    { id: "BK8", title: "Principles of Marketing", author: "Philip Kotler", category: "Business", isbn: "978-0134492513", copies: 3 },
    // Original PDF books published with the project (assets/books/)
    { id: "BK9", title: "UniLib Student Guide to Borrowing", author: "UniLib Library Team", category: "Library Skills", isbn: "", copies: 5, pdfUrl: "assets/books/student-guide-to-borrowing.pdf" },
    { id: "BK10", title: "Effective Study Skills", author: "UniLib Library Team", category: "Study Skills", isbn: "", copies: 5, pdfUrl: "assets/books/effective-study-skills.pdf" },
    { id: "BK11", title: "A Short Guide to Academic Referencing", author: "UniLib Library Team", category: "Academic Writing", isbn: "", copies: 5, pdfUrl: "assets/books/short-guide-to-academic-referencing.pdf" }
  ],
  borrowers: [
    { id: "B1", name: "Ahmed Ali", studentId: "441001", email: "s441001@uni.edu.sa", phone: "0500000001", password: "1234" },
    { id: "B2", name: "Sara Hassan", studentId: "441002", email: "s441002@uni.edu.sa", phone: "0500000002", password: "1234" },
    { id: "B3", name: "Khalid Omar", studentId: "441003", email: "s441003@uni.edu.sa", phone: "0500000003", password: "1234" }
  ],
  loans: [
    { id: "L1", bookId: "BK1", borrowerId: "B1", requested: _day(-19), due: _day(-5), status: "Borrowed" },  // overdue (red)
    { id: "L2", bookId: "BK4", borrowerId: "B1", requested: _day(-12), due: _day(2), status: "Borrowed" },   // due in 2 days (yellow)
    { id: "L3", bookId: "BK2", borrowerId: "B2", requested: _day(-1), due: "", status: "Requested" },
    { id: "L4", bookId: "BK5", borrowerId: "B3", requested: _day(-40), due: _day(-26), returned: _day(-24), status: "Returned" }  // returned 2 days late
  ]
};
