// app.js

"use strict"; // Aktifkan mode ketat JavaScript

// Variabel untuk melacak status aplikasi
let isCustomMode = false; // 'true' jika pengguna sedang membuat papan sendiri
let isSolving = false; // 'true' jika algoritma sedang berjalan
let initialBoardString = ""; // Menyimpan string papan 'soal' asli untuk fungsi reset

// Simpan referensi ke elemen-elemen UI yang sering digunakan
const gridContainer = document.getElementById('sudoku-grid');
const statusBar = document.getElementById('status-bar');
const analysisBar = document.getElementById('analysis-bar');
const speedSlider = document.getElementById('speed-slider');
const speedValue = document.getElementById('speed-value');
const btnCustomMode = document.getElementById('btn-custom-mode');
const toggleMRV = document.getElementById('toggle-mrv');

// Fungsi 'sleep' (jeda) menggunakan async/await
// Mengembalikan Promise yang 'resolve' setelah 'ms' milidetik
const sleep = (ms) => new Promise(res => setTimeout(res, ms));

// Konversi array 2D papan [9][9] menjadi string 81 karakter
function boardArrayToString(board) {
    // Gabungkan setiap baris menjadi string, lalu gabungkan semua baris
    return board.map(row => row.join('')).join('');
}

// Konversi string 81 karakter menjadi array 2D papan [9][9]
function boardStringToArray(str) {
    let board = [];
    // Iterasi untuk 9 baris
    for (let i = 0; i < 9; i++) {
        board.push([]); // Tambah baris baru
        // Iterasi untuk 9 kolom
        for (let j = 0; j < 9; j++) {
            // Ambil karakter di posisi yang sesuai, konversi ke angka (atau 0 jika gagal)
            board[i].push(parseInt(str[i * 9 + j]) || 0);
        }
    }
    return board;
}

// Menggambar keseluruhan papan ke DOM (selalu pakai <input>)
function drawBoard(boardStr) {
    gridContainer.innerHTML = ''; // Kosongkan papan terlebih dahulu
    // PERBAIKAN BUG: initialBoardString HANYA di-set di sini saat papan digambar
    // Ini memastikan 'reset' selalu kembali ke 'soal' yang benar
    initialBoardString = boardStr; 

    // Iterasi untuk 81 sel
    for (let i = 0; i < 81; i++) {
        const val = parseInt(boardStr[i]) || 0; // Ambil nilai sel (0 jika kosong)
        const cell = document.createElement('div'); // Buat 'div' pembungkus
        cell.className = 'sudoku-cell';
        
        const input = document.createElement('input'); // Buat elemen 'input'
        input.type = "number"; // Tipe number (memunculkan keypad numerik di mobile)
        input.id = `cell-${i}`; // ID unik untuk setiap sel
        input.autocomplete = "off"; // Matikan autocomplete browser
        
        // Jika sel tidak kosong, isi nilainya
        if (val !== 0) {
            input.value = val;
        }

        // Cek apakah sedang dalam mode kustom
        if (isCustomMode) {
            input.readOnly = false; // Buat 'input' bisa diedit
            input.className = "custom-number"; // Beri style untuk mode kustom
            
            // FITUR BARU: Event listener untuk validasi input kustom
            input.addEventListener('input', (e) => {
                // Batasi input hanya 1 digit
                if (e.target.value.length > 1) {
                    e.target.value = e.target.value.slice(0, 1);
                }
                const num = parseInt(e.target.value) || 0;
                // Hanya izinkan angka 1-9 (kosongkan jika 0 atau invalid)
                if (num < 0 || num > 9) { e.target.value = ""; }
                
                // Setelah input, validasi seluruh papan untuk menunjukkan bentrok
                updateAllCellValidations();
            });
        } else {
            // Jika bukan mode kustom (mode generate)
            input.readOnly = true; // 'Input' tidak bisa diedit
            if (val !== 0) {
                // Beri style untuk angka 'soal'
                input.className = "given-number";
            }
        }
        
        // Masukkan 'input' ke 'div' sel, lalu masukkan 'div' sel ke 'grid'
        cell.appendChild(input);
        gridContainer.appendChild(cell);
    }
    
    // Jika mode kustom, langsung jalankan validasi saat papan pertama kali digambar
    if (isCustomMode) {
        updateAllCellValidations();
    }
}

// Update tampilan satu sel di DOM (untuk visualisasi algoritma) 
function updateCellDOM(row, col, num, type) {
    // Ambil 'input' berdasarkan koordinat [row, col]
    const input = document.getElementById(`cell-${row * 9 + col}`);
    // Set nilainya (kosong jika 0, atau angka jika > 0)
    input.value = (num === 0) ? "" : num;
    
    // Hapus semua kelas style visualisasi sebelumnya
    input.classList.remove('given-number', 'custom-number', 'placing-number', 'backtracking-number', 'solved-number', 'invalid-cell-custom');
    
    // Tambahkan kelas style baru berdasarkan 'type' (tipe langkah algoritma)
    if (type === 'placing') input.classList.add('placing-number'); // Saat mencoba angka
    else if (type === 'backtracking') input.classList.add('backtracking-number'); // Saat backtrack
    else if (type === 'solved') input.classList.add('solved-number'); // Saat solusi akhir
}

// Mengambil data papan saat ini (string) dari input-input di DOM 
function getBoardStringFromDOM() {
    let boardStr = "";
    // Iterasi 81 sel
    for (let i = 0; i < 81; i++) {
        const input = document.getElementById(`cell-${i}`);
        const val = input.value;
        // Tambahkan nilai ke string (atau "0" jika kosong)
        boardStr += (val === "" || val === null) ? "0" : val;
    }
    
    // Validasi sederhana
    if (boardStr.length !== 81) {
        showError("Papan kustom tidak valid.");
        return null;
    }
    return boardStr;
}

// Menampilkan pesan error di status bar
function showError(message) {
    statusBar.classList.remove('alert-info', 'alert-success');
    statusBar.classList.add('alert-danger'); // Style merah
    statusBar.textContent = message;
    analysisBar.textContent = ""; // Kosongkan bar analisis
}

// Menampilkan pesan status/info di status bar
function showStatus(message) {
    statusBar.classList.remove('alert-danger', 'alert-success');
    statusBar.classList.add('alert-info'); // Style biru
    statusBar.textContent = message;
    analysisBar.textContent = ""; // Kosongkan bar analisis
}

// Menonaktifkan/Mengaktifkan semua kontrol saat algoritma berjalan 
function setControlsDisabled(disabled) {
    isSolving = disabled; // Update state global
    // PERUBAHAN: Selector menargetkan semua tombol/input di dalam kolom kontrol
    document.querySelectorAll('#control-column button, #control-column input').forEach(el => {
        el.disabled = disabled; // Set properti 'disabled'
    });
}

// Validasi semua sel di mode kustom dan tandai yang bentrok 
function updateAllCellValidations() {
    // Hanya jalankan jika dalam mode kustom dan tidak sedang solving
    if (!isCustomMode || isSolving) return;

    // Ambil papan dari DOM dan buat instance Solver sementara
    const boardArray = boardStringToArray(getBoardStringFromDOM());
    const tempSolver = new SudokuSolver(boardArray);
    let hasErrors = false; // Flag untuk melacak jika ada error

    // Iterasi semua sel
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const num = boardArray[r][c]; // Angka di sel
            const input = document.getElementById(`cell-${r * 9 + c}`); // Elemen input sel
            
            // Hanya validasi sel yang tidak kosong
            if (num !== 0) {
                // Cek apakah angka ini 'aman' (tidak bentrok)
                // Kita gunakan method 'isSafe' dari SudokuSolver
                if (tempSolver.isSafe(r, c, num)) {
                    // Jika aman, hapus style error
                    input.classList.remove('invalid-cell-custom');
                } else {
                    // Jika tidak aman (bentrok), tambahkan style error
                    input.classList.add('invalid-cell-custom');
                    hasErrors = true; // Set flag error
                }
            } else {
                // Jika sel kosong, pastikan tidak ada style error
                input.classList.remove('invalid-cell-custom');
            }
        }
    }
    
    // Tampilkan status berdasarkan hasil validasi
    if (hasErrors) {
        showError("Error: Ada angka yang bentrok di papan.");
    } else {
        showStatus("Mode Kustom Aktif. Papan terlihat valid.");
    }
    return !hasErrors; // Kembalikan 'true' jika valid, 'false' jika ada error
}


// Tombol Generate Papan Baru
document.getElementById('btn-generate').addEventListener('click', () => {
    if (isSolving) return; // Jangan lakukan apa-apa jika sedang solving
    
    // Jika sebelumnya dalam mode kustom, matikan
    if (isCustomMode) {
        isCustomMode = false;
        btnCustomMode.classList.remove('active', 'btn-secondary');
        btnCustomMode.classList.add('btn-outline-secondary');
    }
    
    // Ambil string papan acak dari database (ALL_BOARDS)
    const boardStr = ALL_BOARDS[Math.floor(Math.random() * ALL_BOARDS.length)];
    
    drawBoard(boardStr); // Gambar papan baru (ini juga set initialBoardString)
    showStatus(`Papan baru di-generate. Tekan 'Mulai Visualisasi'.`);
});

// Tombol Mode Papan Kustom
btnCustomMode.addEventListener('click', (e) => {
    if (isSolving) return; // Jangan lakukan apa-apa jika sedang solving

    isCustomMode = !isCustomMode; // Toggle status mode kustom
    const btn = e.currentTarget; // Tombol yang diklik
    
    if (isCustomMode) {
        // Aktifkan mode kustom
        btn.classList.add('active', 'btn-secondary');
        btn.classList.remove('btn-outline-secondary');
        drawBoard("0".repeat(81)); // Gambar papan kosong
        showStatus("Mode Kustom Aktif. Isi papan dan tekan 'Selesaikan'.");
    } else {
        // Matikan mode kustom
        btn.classList.remove('active', 'btn-secondary');
        btn.classList.add('btn-outline-secondary');
        drawBoard(ALL_BOARDS[0]); // Kembali ke papan default
        showStatus("Mode Generate Aktif. Silakan generate papan.");
    }
});

// Tombol Mulai Visualisasi 
document.getElementById('btn-solve-visual').addEventListener('click', () => {
    if (isSolving) return; // Jangan lakukan apa-apa jika sedang solving

    // Auto-reset jika papan sudah terisi penuh (solved)
    const currentBoardStr_visual = getBoardStringFromDOM();
    if (!currentBoardStr_visual.includes("0")) {
        drawBoard(initialBoardString); // Reset ke papan soal awal
    }
    
    // Validasi papan kustom sebelum memulai
    if(isCustomMode && !updateAllCellValidations()) {
         showError("Papan kustom tidak valid. Perbaiki angka yang bentrok.");
         return; // Hentikan eksekusi
    }
    
    // Ambil papan dari DOM
    const boardStr = getBoardStringFromDOM();
    
    // BUG 1 (FIX): Kunci papan kustom sebagai 'soal'
    // Jika mode kustom, set 'initialBoardString' ke papan yg diisi pengguna
    if (isCustomMode) {
         initialBoardString = boardStr;
    }
    
    // Siapkan parameter untuk solver
    const boardArray = boardStringToArray(boardStr);
    const delay = parseInt(speedSlider.value, 10); // Ambil delay dari slider
    const useMRV = toggleMRV.checked; // Cek apakah MRV diaktifkan
    
    // Buat instance solver dan mulai
    const solver = new SudokuSolver(boardArray);
    solver.solve(true, delay, useMRV); // Panggil dengan visualisasi=true
});

// Tombol Selesaikan (Instan)
document.getElementById('btn-solve-instant').addEventListener('click', () => {
    if (isSolving) return; // Jangan lakukan apa-apa jika sedang solving

    // Auto-reset jika papan sudah terisi penuh (solved)
    const currentBoardStr_instant = getBoardStringFromDOM();
    if (!currentBoardStr_instant.includes("0")) {
        drawBoard(initialBoardString); // Reset ke papan soal awal
    }

    // Validasi papan kustom sebelum memulai
    if(isCustomMode && !updateAllCellValidations()) {
         showError("Papan kustom tidak valid. Perbaiki angka yang bentrok.");
         return; // Hentikan eksekusi
    }

    // Ambil papan dari DOM
    const boardStr = getBoardStringFromDOM();

    if (isCustomMode) {
         initialBoardString = boardStr;
    }
    
    // Siapkan parameter untuk solver
    const boardArray = boardStringToArray(boardStr); 
    const useMRV = toggleMRV.checked; // Cek apakah MRV diaktifkan
    
    // Buat instance solver dan mulai
    const solver = new SudokuSolver(boardArray);
    solver.solve(false, 0, useMRV); // Panggil tanpa visualisasi (visualize=false, delay=0)
});

document.getElementById('btn-reset').addEventListener('click', () => {
    if (isSolving) return; // Jangan lakukan apa-apa jika sedang solving
    drawBoard(initialBoardString); // Gambar ulang papan 'soal' ASLI
    showStatus("Papan di-reset.");
});

speedSlider.addEventListener('input', (e) => {
    // Update teks nilai di sebelah slider
    speedValue.textContent = e.target.value;
});

// Jalankan setelah semua elemen DOM selesai dimuat
document.addEventListener('DOMContentLoaded', () => {
    drawBoard(ALL_BOARDS[0]); // Gambar papan default pertama
    showStatus("Selamat datang! Silakan generate papan.");
});
