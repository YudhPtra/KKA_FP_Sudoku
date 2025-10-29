// sudoku_solver.js

class SudokuSolver {
    // Constructor untuk inisialisasi pemecah
    constructor(boardArray) {
        // Salin papan (board) agar tidak mengubah array aslinya
        // Ini adalah 'deep copy' dangkal, cukup untuk array 2D berisi nilai primitif
        this.board = boardArray.map(row => [...row]);
        // Inisialisasi penghitung langkah (jumlah pemanggilan rekursif)
        this.steps = 0;
    }

    // Metode #1: Cari sel kosong (0) secara standar
    // Iterasi dari kiri-atas (baris 0, kolom 0)
    findEmptyCell_Standard() {
        // Iterasi setiap baris
        for (let r = 0; r < 9; r++) {
            // Iterasi setiap kolom
            for (let c = 0; c < 9; c++) {
                // Jika sel bernilai 0 (kosong)
                if (this.board[r][c] === 0) {
                    // Kembalikan koordinatnya [baris, kolom]
                    return [r, c];
                }
            }
        }
        // Jika tidak ada sel kosong, kembalikan null (papan sudah penuh)
        return null;
    }
    
    // Metode #2: Cari sel kosong menggunakan heuristik MRV (Minimum Remaining Values)
    // Ini memilih sel kosong yang memiliki *paling sedikit* kemungkinan angka yang valid
    findEmptyCell_MRV() {
        let minRemaining = 10; // Inisialisasi jumlah minimum (lebih dari 9 agar selalu ter-update)
        let bestCell = null; // Inisialisasi sel terbaik
        
        // Iterasi setiap baris
        for (let r = 0; r < 9; r++) {
            // Iterasi setiap kolom
            for (let c = 0; c < 9; c++) {
                // Jika selnya kosong
                if (this.board[r][c] === 0) {
                    // Mulai hitung kemungkinan angka yang valid untuk sel ini
                    let count = 0;
                    // Coba setiap angka dari 1 sampai 9
                    for (let num = 1; num <= 9; num++) {
                        // Cek apakah angka 'num' aman ditempatkan di sini
                        if (this.isSafe(r, c, num)) {
                            count++; // Tambah hitungan jika valid
                        }
                    }
                    
                    // Cek apakah sel ini memiliki kemungkinan lebih sedikit dari minimum saat ini
                    if (count < minRemaining) {
                        minRemaining = count; // Update nilai minimum
                        bestCell = [r, c]; // Simpan sel ini sebagai kandidat terbaik
                    }
                    
                    // Optimasi: Jika ada sel dengan 0 kemungkinan, algoritma pasti gagal
                    // Kita bisa langsung kembalikan sel ini untuk memicu backtrack lebih awal
                    if (minRemaining === 0) return bestCell;
                }
            }
        }
        // Kembalikan sel terbaik (dengan kemungkinan paling sedikit)
        return bestCell;
    }

    // Fungsi untuk mengecek apakah 'num' aman ditempatkan di [row, col]
    isSafe(row, col, num) {
        // Cek Baris: Iterasi semua kolom di baris ini
        for (let c = 0; c < 9; c++) {
            // Jika angka 'num' sudah ada di baris ini (dan bukan di sel yg sedang dicek)
            if (this.board[row][c] === num && c !== col) return false;
        }
        
        // Cek Kolom: Iterasi semua baris di kolom ini
        for (let r = 0; r < 9; r++) {
            // Jika angka 'num' sudah ada di kolom ini (dan bukan di sel yg sedang dicek)
            if (this.board[r][col] === num && r !== row) return false;
        }
        
        // Cek Box 3x3
        // Tentukan koordinat awal (kiri-atas) dari box 3x3
        const boxStartRow = Math.floor(row / 3) * 3;
        const boxStartCol = Math.floor(col / 3) * 3;
        
        // Iterasi 3 baris di dalam box
        for (let r = boxStartRow; r < boxStartRow + 3; r++) {
            // Iterasi 3 kolom di dalam box
            for (let c = boxStartCol; c < boxStartCol + 3; c++) {
                // Jika angka 'num' sudah ada di box ini (dan bukan di sel yg sedang dicek)
                if (this.board[r][c] === num && (r !== row || c !== col)) return false;
            }
        }
        
        // Jika lolos semua pengecekan, angka 'num' aman
        return true;
    }

    // Fungsi utama (wrapper) untuk memulai proses pemecahan
    async solve(visualize, delay, useMRV) {
        setControlsDisabled(true); // Nonaktifkan tombol-tombol UI
        this.steps = 0; // Reset penghitung langkah
        const startTime = performance.now(); // Catat waktu mulai
        
        // Panggil fungsi pemecah rekursif yang inti
        const solved = await this._solveRecursive(visualize, delay, useMRV);
        
        const endTime = performance.now(); // Catat waktu selesai
        const duration = (endTime - startTime) / 1000; // Hitung durasi dalam detik
        
        setControlsDisabled(false); // Aktifkan kembali tombol UI
        
        // Cek apakah solusi ditemukan
        if (solved) {
            this.drawFinalSolution(); // Gambar solusi akhir di papan
            // Tampilkan status sukses
            statusBar.classList.remove('alert-info', 'alert-danger');
            statusBar.classList.add('alert-success');
            statusBar.textContent = "SOLUSI DITEMUKAN!";
        } else {
            // Jika tidak ada solusi, tampilkan pesan error
            showError("Tidak ada solusi untuk papan ini.");
        }
        
        // Siapkan label untuk analisis (MRV atau Standar)
        const mrvText = useMRV ? "(Optimasi MRV)" : "(Standar)";
        // Tampilkan statistik waktu dan langkah
        analysisBar.textContent = `Waktu: ${duration.toFixed(4)} dtk | Langkah (Rekursi): ${this.steps.toLocaleString('id-ID')} ${mrvText}`;
    }

    // Fungsi inti rekursif yang menggunakan algoritma backtracking
    async _solveRecursive(visualize, delay, useMRV) {
        // Tambah penghitung langkah setiap kali fungsi ini dipanggil
        this.steps++;
        
        // Cari sel kosong berikutnya, gunakan metode yang dipilih (MRV atau Standar)
        const emptyCell = useMRV ? this.findEmptyCell_MRV() : this.findEmptyCell_Standard();
        
        // BASE CASE: Jika tidak ada sel kosong, berarti Sudoku sudah terpecahkan
        if (!emptyCell) return true;
        
        // Dapatkan koordinat [baris, kolom] dari sel kosong
        const [row, col] = emptyCell;
        
        // Coba semua kemungkinan angka (1 sampai 9)
        for (let num = 1; num <= 9; num++) {
            
            // Cek apakah angka 'num' valid (aman) ditempatkan di [row, col]
            if (this.isSafe(row, col, num)) {
                
                // Angka 'num' terlihat valid, kita coba tempatkan
                this.board[row][col] = num; // Tempatkan angka di papan (internal)
                
                // Jika visualisasi aktif, update UI
                if (visualize) {
                    // Update tampilan sel di UI (beri warna 'placing')
                    updateCellDOM(row, col, num, 'placing');
                    // Tampilkan status di UI
                    showStatus(`Mencoba ${num} di (${row},${col}) | Langkah: ${this.steps}`);
                    // Beri jeda (delay) agar proses terlihat
                    if (delay > 0) await sleep(delay);
                }

                // Panggil fungsi ini lagi untuk sel kosong berikutnya
                if (await this._solveRecursive(visualize, delay, useMRV)) {
                    // Jika panggilan rekursif mengembalikan 'true', berarti solusi ditemukan
                    return true;
                }

                // Jika kita sampai di sini, artinya panggilan rekursif di atas gagal (mentok)
                // Angka 'num' yang kita coba tadi ternyata salah
                
                // Kembalikan sel ke kondisi semula (kosong)
                this.board[row][col] = 0;
                
                // Jika visualisasi aktif, update UI untuk menunjukkan backtrack
                if (visualize) {
                    // Update tampilan sel di UI (beri warna 'backtracking')
                    updateCellDOM(row, col, 0, 'backtracking');
                    // Tampilkan status backtrack di UI
                    showStatus(`BACKTRACK! Gagal dgn ${num} di (${row},${col})`);
                    // Beri jeda (delay) agar proses terlihat
                    if (delay > 0) await sleep(delay);
                }
                
                // Loop 'for' akan lanjut ke angka berikutnya (num + 1)
            }
        }
        
        // Jika semua angka (1-9) sudah dicoba dan tidak ada yang berhasil, kembalikan 'false' untuk memicu backtrack di level pemanggil sebelumnya
        return false;
    }
    
    // Menggambar solusi akhir ke UI
    // Hanya mengisi sel-sel yang awalnya kosong
    drawFinalSolution() {
        // Ambil data papan awal (sebelum dipecahkan)
        const initialArray = boardStringToArray(initialBoardString);
        
        // Iterasi semua baris
        for(let r=0; r<9; r++) {
            // Iterasi semua kolom
            for(let c=0; c<9; c++) {
                // Cek apakah sel ini *awalnya* kosong
                if (initialArray[r][c] === 0) {
                    // Jika ya, update UI-nya dengan angka solusi (beri warna 'solved')
                    updateCellDOM(r, c, this.board[r][c], 'solved');
                }
            }
        }
    }
}
