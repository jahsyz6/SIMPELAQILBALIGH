import React, { useState, useEffect } from 'react';

// ==========================================
// KONFIGURASI KONEKSI GOOGLE SHEETS API
// ==========================================
const DEFAULT_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbz9tjxj2PLa8CKRLb_MG8agoFcMtBvTLzDAddkQTN5c36nUGPJZe6t5DZYEKnkedrV2/exec";

export default function App() {
  const [scriptUrl, setScriptUrl] = useState(DEFAULT_SCRIPT_URL);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Menghubungkan ke Spreadsheet...");
  const [toast, setToast] = useState(null);

  // Data Master & Transaksi
  const [mentors, setMentors] = useState([]);
  const [students, setStudents] = useState([]);
  const [pertemuanList, setPertemuanList] = useState([]);
  const [indikatorList, setIndikatorList] = useState([]);
  const [reports, setReports] = useState([]);
  const [responses, setResponses] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [logs, setLogs] = useState([]);

  // Session State
  const [currentUser, setCurrentUser] = useState(null); // { role, id, name, group }
  const [currentView, setCurrentView] = useState('login'); 
  
  // Interactive States
  const [selectedPeriod, setSelectedPeriod] = useState(1); // 1 - 8
  const [selectedPeriodForReport, setSelectedPeriodForReport] = useState(null);
  const [selectedMenteeId, setSelectedMenteeId] = useState('');
  
  // Filter Wakakur / Kepsek
  const [filterPeriod, setFilterPeriod] = useState('ALL');

  // Evaluasi Form State (Hanya untuk Wakakur)
  const [evalTargetMentor, setEvalTargetMentor] = useState(null);
  const [evalBulan, setEvalBulan] = useState('Oktober 2026');
  const [evalCatatan, setEvalCatatan] = useState('');

  // Show Toast Helper
  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Helper Format Tanggal
  const formatDate = (isoString) => {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      return isNaN(d) ? isoString : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch(e) { return isoString; }
  };

  // Fetch Data from Google Sheets API
  const fetchDataFromSheet = async (urlToUse) => {
    setIsLoadingData(true);
    setLoadingMessage("Mengambil data dari Google Spreadsheet...");
    try {
      const res = await fetch(urlToUse || scriptUrl);
      const text = await res.text();
      
      // Cegah error JSON parse jika Google mengirimkan HTML (Error Page / Login Redirect)
      if (text.trim().startsWith('<')) {
        console.warn("Respons berupa HTML. Kemungkinan Apps Script belum di-deploy dengan akses 'Siapa Saja' atau URL salah.");
        loadDummyData();
        showToast("Koneksi diblokir oleh Google (Butuh Akses Publik). Menggunakan mode simulasi lokal.", "error");
        return;
      }

      const data = JSON.parse(text);
      if (data) {
        setMentors(data.MENTOR || []);
        setStudents(data.MURID || []);
        setPertemuanList(data.PERTEMUAN || []);
        setIndikatorList(data.INDIKATOR || []);
        setReports(data.LAPORAN_MENTOR || []);
        setResponses(data.RESPONS_ORTU || []);
        setEvaluations(data.EVALUASI_MENTOR || []);
        setLogs(data.LOG_AKTIVITAS || []);
        setIsConnected(true);
        showToast("Berhasil terhubung ke Spreadsheet sekolah!", "success");
      }
    } catch (err) {
      console.warn("Error fetching data:", err.message);
      loadDummyData();
      showToast("Gagal terhubung ke URL Apps Script. Menggunakan mode simulasi lokal.", "error");
    } finally {
      setIsLoadingData(false);
    }
  };

  const loadDummyData = () => {
    setMentors([
      { id: 'M01', name: 'Faina', group: 'VIII-A1', status: 'Aktif' },
      { id: 'M02', name: 'Tiya Musanna', group: 'VIII-A2', status: 'Aktif' },
      { id: 'M03', name: 'Berlian Nurul F', group: 'VIII-A3', status: 'Aktif' }
    ]);
    setStudents([
      { id: 'K8-001', realId: 'RESMI-01', name: 'ADIFA KHANZA MAHARANI', class: 'VIII-A1', mentorId: 'M01', status: 'Aktif' },
      { id: 'K8-002', realId: 'RESMI-02', name: 'AFIQAH NUR AZZAHRA', class: 'VIII-A1', mentorId: 'M01', status: 'Aktif' },
    ]);
    setPertemuanList(Array.from({ length: 25 }, (_, i) => ({
      id: i + 1,
      theme: `Tema Aqil Baligh #${i + 1}`,
      bpi: 'Kaitan BPI',
      label: `Pertemuan ${i + 1}`,
      status: 'Aktif',
      period: Math.floor(i / 3) + 1 
    })));
    setIndikatorList(Array.from({ length: 25 }, (_, i) => ({
      id: `P${String(i+1).padStart(2,'0')}-I01`,
      pertId: i + 1,
      name: `Indikator Pertemuan ${i + 1}`,
      desc: `Siswa menunjukkan kedisiplinan ke-${i + 1}.`,
      status: 'Aktif'
    })));
    setIsConnected(true);
  };

  useEffect(() => {
    fetchDataFromSheet(DEFAULT_SCRIPT_URL);
  }, []);

  // Post Data Helper
  const sendToSheet = async (action, payload) => {
    try {
      await fetch(scriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, data: payload })
      });
    } catch (e) {
      console.warn("Sync error:", e.message);
    }
  };

  // Login Handler
  const handleLogin = (inputId) => {
    const cleanId = inputId.trim();
    if (!cleanId) {
      showToast("Masukkan ID Login Anda terlebih dahulu.", "error");
      return;
    }

    if (cleanId.toUpperCase() === 'WAKA') {
      const user = { role: 'WAKAKUR', id: 'WAKA', name: 'Siti Marhamah', group: 'Manajemen Sekolah' };
      setCurrentUser(user);
      setCurrentView('wakakur_dash');
      showToast("Selamat datang, Ustadzah Siti Marhamah (Wakakur)");
      logActivity(user.id, user.role, 'Login Wakakur');
      return;
    }

    if (cleanId.toUpperCase() === 'KEPSEK') {
      const user = { role: 'KEPSEK', id: 'KEPSEK', name: 'Rika Afriyanti', group: 'Kepala Sekolah' };
      setCurrentUser(user);
      setCurrentView('kepsek_dash');
      showToast("Selamat datang, Ustadzah Rika Afriyanti (Kepala Sekolah)");
      logActivity(user.id, user.role, 'Login Kepala Sekolah');
      return;
    }

    // Cek Mentor
    const foundMentor = mentors.find(m => m.id.toLowerCase() === cleanId.toLowerCase());
    if (foundMentor) {
      const user = { role: 'MENTOR', id: foundMentor.id, name: foundMentor.name, group: foundMentor.group };
      setCurrentUser(user);
      setCurrentView('mentor_dash');
      showToast(`Selamat datang, Ustadz/Ustadzah ${foundMentor.name}`);
      logActivity(user.id, user.role, 'Login Mentor');
      return;
    }

    // Cek Orang Tua 
    const foundStudent = students.find(s => 
      s.id.toLowerCase() === cleanId.toLowerCase() || 
      (s.realId && s.realId.toLowerCase() === cleanId.toLowerCase())
    );
    if (foundStudent) {
      const user = { role: 'ORTU', id: foundStudent.id, name: foundStudent.name, group: foundStudent.class, student: foundStudent };
      setCurrentUser(user);
      setCurrentView('ortu_dash');
      showToast(`Login berhasil untuk Ananda ${foundStudent.name}`);
      logActivity(user.id, user.role, 'Login Orang Tua', foundStudent.id);
      return;
    }

    showToast("ID tidak ditemukan. Silakan periksa kembali.", "error");
  };

  const logActivity = (userId, role, aktivitas, muridId = '', pertId = '', keterangan = '') => {
    const newLog = {
      timestamp: new Date().toISOString(),
      userId: `${userId} (${role})`,
      aktivitas,
      muridId,
      pertemuan: pertId,
      keterangan
    };
    setLogs(prev => [newLog, ...prev]);
    sendToSheet('addLog', newLog);
  };

  const handleLogout = () => {
    if (currentUser) {
      logActivity(currentUser.id, currentUser.role, 'Logout');
    }
    setCurrentUser(null);
    setCurrentView('login');
    showToast("Anda telah keluar sesi.");
  };

  // Helper Perhitungan & Statistik
  const getMenteeByMentor = (mentorId) => students.filter(s => s.mentorId === mentorId);
  
  const getPertemuanByPeriod = (period) => {
    return pertemuanList.filter(p => (p.period || Math.ceil(p.id / 3)) === Number(period));
  };

  // Perhitungan Konsistensi Laporan (Otomatis berdasarkan total 25 pertemuan)
  const calculateKonsistensiScore = (mentorId) => {
    const menteeList = getMenteeByMentor(mentorId);
    if (menteeList.length === 0 || pertemuanList.length === 0) return 0;
    const totalExpectedReports = menteeList.length * pertemuanList.length; // 25 pertemuan target
    // Menghitung jumlah laporan valid per indikator yang telah diisi mentor
    const actualReports = reports.filter(r => r.mentorId === mentorId && Number(r.pertId) > 0).length;
    const ratio = Math.min(1, actualReports / totalExpectedReports);
    return Math.round(ratio * 100);
  };

  // Perhitungan Komunikasi Orang Tua (Otomatis berdasarkan pengisian catatan laporan)
  const calculateKomunikasiScore = (mentorId) => {
    const mentorReports = reports.filter(r => r.mentorId === mentorId && Number(r.pertId) > 0);
    if (mentorReports.length === 0) return 0;
    // Menghitung berapa laporan yang secara spesifik memiliki catatan dari mentor
    const reportsWithNotes = mentorReports.filter(r => r.catatan && r.catatan.trim().length > 0);
    const ratio = Math.min(1, reportsWithNotes.length / mentorReports.length);
    return Math.round(ratio * 100);
  };

  // Render Login Page
  if (currentView === 'login') {
    return (
      <div style={styles.loginContainer}>
        <div style={styles.loginCard}>
          
          {/* Header Card Login yang Modern & Profesional */}
          <div style={{
            background: 'linear-gradient(135deg, #1b5e20 0%, #4caf50 100%)',
            margin: '-24px -24px 24px -24px',
            padding: '36px 20px',
            borderRadius: '12px 12px 0 0',
            color: 'white',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            boxShadow: '0 4px 10px rgba(0,0,0,0.1)'
          }}>
            {/* Ikon Buku / Edukasi Modern (Inline SVG) */}
            <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '16px', filter: 'drop-shadow(0px 2px 4px rgba(0,0,0,0.2))' }}>
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
            </svg>
            
            <div style={{ fontSize: '11px', fontWeight: 'bold', letterSpacing: '1px', background: 'rgba(255,255,255,0.2)', padding: '4px 12px', borderRadius: '20px', marginBottom: '8px' }}>
              SMPIT AL MADINAH
            </div>
            <h1 style={{ fontSize: '24px', margin: '0 0 4px 0', fontWeight: '800', textShadow: '0 2px 4px rgba(0,0,0,0.2)', textAlign: 'center' }}>
              SIMPEL AQIL BALIGH
            </h1>
            <p style={{ fontSize: '13px', margin: 0, opacity: 0.9, textAlign: 'center', maxWidth: '280px' }}>
              Sistem Monitoring Perkembangan Mentoring Kelas 8
            </p>
          </div>
          
          <form onSubmit={(e) => {
            e.preventDefault();
            handleLogin(e.target.elements.loginId.value);
          }} style={styles.formGroup}>
            <label style={styles.label}>Masukkan ID Login (Mentor / ID Murid):</label>
            <input 
              name="loginId" 
              type="text" 
              placeholder="Contoh: M01 atau K8-001" 
              style={styles.input} 
              required
            />
            <button type="submit" style={styles.primaryBtn}>Masuk Aplikasi</button>
          </form>

          <div style={styles.hintBox}>
            <p style={styles.hintTitle}>💡 Panduan Akses Cepat:</p>
            <ul style={styles.hintList}>
              <li><strong>Mentor:</strong> Masukkan ID Mentor Anda (Cth: <code>M01</code> s.d. <code>M07</code>)</li>
              <li><strong>Orang Tua:</strong> Masukkan ID Murid anak Anda (Cth: <code>K8-001</code>)</li>
            </ul>
          </div>

          <div style={{ marginTop: '20px', fontSize: '12px', color: '#666', borderTop: '1px solid #eee', paddingTop: '10px' }}>
            Status Koneksi: <span style={{ color: isConnected ? 'green' : 'red', fontWeight: 'bold' }}>{isConnected ? 'Terhubung (Live)' : 'Offline / Simulasi'}</span>
          </div>
        </div>

        {toast && <div style={{...styles.toast, background: toast.type === 'error' ? '#C62828' : '#2E7D32'}}>{toast.msg}</div>}
      </div>
    );
  }

  return (
    <div style={styles.appContainer}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div>
          <span style={{ fontSize: '13px', background: '#e8f5e9', color: '#2e7d32', padding: '4px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
            {currentUser.role}
          </span>
          <h2 style={{ margin: '4px 0 0 0', fontSize: '18px', color: '#1b5e20' }}>{currentUser.name}</h2>
          <span style={{ fontSize: '12px', color: '#666' }}>{currentUser.group}</span>
        </div>
        <button onClick={handleLogout} style={styles.logoutBtn}>Keluar</button>
      </header>

      {/* Main Content Area */}
      <main style={styles.mainContent}>
        
        {/* ================= MENTOR DASHBOARD ================= */}
        {currentUser.role === 'MENTOR' && currentView === 'mentor_dash' && (
          <div>
            <div style={styles.cardInfo}>
              <h3 style={{ margin: '0 0 8px 0', color: '#1b5e20' }}>Panel Kontrol Mentor</h3>
              <p style={{ margin: 0, fontSize: '14px', color: '#444' }}>
                Pengisian laporan kini dilakukan <strong>per Periode</strong> (menggabungkan ~3 pertemuan).
              </p>
            </div>

            {/* Periode Selector Tabs (1 - 8) */}
            <div style={styles.periodTabs}>
              {Array.from({ length: 8 }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => setSelectedPeriod(p)}
                  style={{
                    ...styles.periodTabBtn,
                    background: selectedPeriod === p ? '#2e7d32' : '#f1f8e9',
                    color: selectedPeriod === p ? '#fff' : '#2e7d32',
                    borderColor: selectedPeriod === p ? '#1b5e20' : '#c8e6c9'
                  }}
                >
                  Periode {p}
                </button>
              ))}
            </div>

            <h4 style={{ color: '#333', borderBottom: '2px solid #c8e6c9', paddingBottom: '6px' }}>
              Laporan Gabungan - Periode {selectedPeriod}
            </h4>

            <div style={styles.gridContainer}>
              {(() => {
                const mentees = getMenteeByMentor(currentUser.id);
                const pertemuanInPeriod = getPertemuanByPeriod(selectedPeriod);
                const expectedReportsForPeriod = mentees.length * pertemuanInPeriod.length;
                
                // Menghitung indikator pertemuan yang telah diisi dalam periode ini
                const reportedCount = reports.filter(r => 
                  r.mentorId === currentUser.id && 
                  pertemuanInPeriod.some(p => Number(p.id) === Number(r.pertId))
                ).length;
                
                const isComplete = mentees.length > 0 && reportedCount >= expectedReportsForPeriod;

                return (
                  <div style={styles.cardPertemuan}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={styles.badgePertemuan}>Laporan Periode {selectedPeriod}</span>
                      <span style={{ fontSize: '12px', fontWeight: 'bold', color: isComplete ? '#2E7D32' : '#F9A825' }}>
                        {reportedCount}/{expectedReportsForPeriod} Indikator Terlapor
                      </span>
                    </div>
                    <p style={{ fontSize: '13px', color: '#444', marginTop: '12px', marginBottom: '4px', fontWeight: 'bold' }}>Cakupan Indikator:</p>
                    <ul style={{ fontSize: '12px', color: '#666', margin: '0 0 12px 0', paddingLeft: '20px' }}>
                      {pertemuanInPeriod.map(p => {
                         const ind = indikatorList.find(i => Number(i.pertId) === Number(p.id));
                         return <li key={p.id}>{ind ? ind.desc : p.theme}</li>
                      })}
                    </ul>
                    
                    <button 
                      onClick={() => {
                        setSelectedPeriodForReport(selectedPeriod);
                        const menteesList = getMenteeByMentor(currentUser.id);
                        if (menteesList.length > 0) {
                          setSelectedMenteeId(menteesList[0].id); // Set default ke anak pertama
                        }
                        setCurrentView('form_laporan');
                      }}
                      style={styles.primaryBtn}
                    >
                      Isi / Perbarui Laporan Periode Ini
                    </button>
                  </div>
                );
              })()}
            </div>

            {/* FITUR BARU: Pemantauan Respons Orang Tua */}
            <div style={{ marginTop: '24px' }}>
              <h4 style={{ color: '#1b5e20', borderBottom: '2px solid #c8e6c9', paddingBottom: '6px', marginBottom: '12px' }}>
                Status Laporan & Respons Ortu (Periode {selectedPeriod})
              </h4>
              <div style={{ display: 'grid', gap: '10px' }}>
                {getMenteeByMentor(currentUser.id).map(mentee => {
                  const pertemuanInPeriod = getPertemuanByPeriod(selectedPeriod);
                  const reportedCount = pertemuanInPeriod.filter(p => 
                    reports.find(r => r.mentorId === currentUser.id && r.muridId === mentee.id && Number(r.pertId) === Number(p.id))
                  ).length;
                  
                  const isLaporanLengkap = pertemuanInPeriod.length > 0 && reportedCount >= pertemuanInPeriod.length;
                  const resp = responses.find(res => res.muridId === mentee.id && res.pertId === `Periode-${selectedPeriod}`);
                  const isResponded = !!resp;

                  let statusColor = '#9E9E9E'; 
                  let statusBg = '#f5f5f5';
                  let statusText = 'Belum Ada Laporan';
                  
                  if (isLaporanLengkap && isResponded) {
                    statusColor = '#2E7D32'; statusBg = '#e8f5e9'; statusText = 'Selesai (Ortu Merespons)';
                  } else if (isLaporanLengkap && !isResponded) {
                    statusColor = '#E65100'; statusBg = '#FFF3E0'; statusText = 'Menunggu Respons Ortu';
                  } else if (reportedCount > 0 && !isLaporanLengkap) {
                    statusColor = '#1565C0'; statusBg = '#E3F2FD'; statusText = 'Laporan Belum Lengkap';
                  }

                  return (
                    <div key={mentee.id} style={{ ...styles.cardPertemuan, padding: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <p style={{ margin: '0 0 4px 0', fontWeight: 'bold', fontSize: '13px', color: '#222' }}>{mentee.name}</p>
                        <span style={{ fontSize: '11px', background: '#e0e0e0', padding: '2px 6px', borderRadius: '4px' }}>{mentee.class}</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '11px', fontWeight: 'bold', color: statusColor, background: statusBg, padding: '4px 8px', borderRadius: '4px', display: 'inline-block' }}>
                          {statusText}
                        </div>
                        {isLaporanLengkap && !isResponded && (
                          <div style={{ fontSize: '10px', color: '#C62828', marginTop: '4px', fontWeight: 'bold' }}>
                            *Silakan ingatkan Ortu
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Evaluasi dari Wakakur untuk Mentor */}
            <div style={{ marginTop: '24px', background: '#fff', padding: '16px', borderRadius: '8px', border: '1px solid #c8e6c9' }}>
              <h4 style={{ margin: '0 0 8px 0', color: '#1b5e20' }}>Evaluasi & Catatan Wakakur</h4>
              {(() => {
                const evalData = evaluations.find(e => e.mentorId === currentUser.id);
                if (!evalData || evalData.dilihat !== 'DIPUBLIKASIKAN') {
                  return <p style={{ fontSize: '13px', color: '#666', fontStyle: 'italic' }}>Belum ada evaluasi bulanan yang dipublikasikan oleh Wakakur.</p>;
                }
                return (
                  <div style={{ background: '#f1f8e9', padding: '12px', borderRadius: '6px' }}>
                    <p style={{ margin: '0 0 6px 0', fontSize: '14px' }}><strong>Bulan:</strong> {evalData.bulan}</p>
                    <p style={{ margin: '0 0 6px 0', fontSize: '14px' }}><strong>Skor Konsistensi Laporan:</strong> {calculateKonsistensiScore(currentUser.id)} / 100</p>
                    <p style={{ margin: '0 0 6px 0', fontSize: '14px' }}><strong>Skor Komunikasi Ortu:</strong> {calculateKomunikasiScore(currentUser.id)} / 100</p>
                    <p style={{ margin: '0', fontSize: '14px' }}><strong>Catatan Wakakur:</strong> {evalData.catatan || '-'}</p>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* ================= FORM CHECKLIST LAPORAN MENTOR PER PERIODE ================= */}
        {currentUser.role === 'MENTOR' && currentView === 'form_laporan' && selectedPeriodForReport && (
          <div style={{ background: '#fff', padding: '16px', borderRadius: '8px', border: '1px solid #ddd' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #eee', paddingBottom: '12px' }}>
              <h3 style={{ margin: 0, color: '#000', fontSize: '18px' }}>Form Pengisian - Periode {selectedPeriodForReport}</h3>
              <button 
                onClick={() => setCurrentView('mentor_dash')} 
                style={{ background: 'transparent', border: 'none', color: '#666', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px' }}
              >
                ✖ Tutup
              </button>
            </div>

            <label style={{...styles.label, color: '#1565C0'}}>Pilih Mentee:</label>
            <select 
              value={selectedMenteeId}
              onChange={(e) => setSelectedMenteeId(e.target.value)}
              style={{...styles.input, marginBottom: '20px', fontSize: '15px', padding: '12px'}}
            >
              {getMenteeByMentor(currentUser.id).map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.class})</option>
              ))}
            </select>

            {(() => {
              const mentee = getMenteeByMentor(currentUser.id).find(m => m.id === selectedMenteeId);
              if (!mentee) return null;

              const pertemuanInPeriod = getPertemuanByPeriod(selectedPeriodForReport);
              
              // Cek status laporan existing
              const existingReports = pertemuanInPeriod.map(p => 
                reports.find(r => r.mentorId === currentUser.id && r.muridId === mentee.id && Number(r.pertId) === Number(p.id))
              ).filter(Boolean);
              
              const firstReport = existingReports[0];
              const currentNotes = firstReport ? firstReport.catatan : '';

              return (
                <div key={mentee.id} style={{ animation: 'fadeIn 0.3s ease-in-out' }}>
                  
                  {/* Menampilkan Tanggal Laporan Dibuat */}
                  {firstReport && firstReport.timestamp && (
                    <div style={{ fontSize: '12px', color: '#1565C0', marginBottom: '16px', fontWeight: 'bold', background: '#E3F2FD', padding: '8px', borderRadius: '6px', display: 'inline-block' }}>
                      ✓ Terakhir diisi: {formatDate(firstReport.timestamp)}
                    </div>
                  )}

                  {/* Rendering Indikator Secara Terpisah untuk Capaian */}
                  <div style={{ background: '#fafafa', border: '1px solid #eee', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
                    {pertemuanInPeriod.map((p, idx) => {
                      const ind = indikatorList.find(i => Number(i.pertId) === Number(p.id));
                      const rep = reports.find(r => r.mentorId === currentUser.id && r.muridId === mentee.id && Number(r.pertId) === Number(p.id));
                      const currentStatus = rep ? rep.status : 'TERLIHAT';
                      const currentNote = rep ? rep.catatan : '';

                      return (
                        <div key={p.id} style={{ marginBottom: '24px', paddingBottom: idx < pertemuanInPeriod.length - 1 ? '16px' : '0', borderBottom: idx < pertemuanInPeriod.length - 1 ? '1px dashed #ccc' : 'none' }}>
                          <p style={{ fontSize: '14px', color: '#333', margin: '0 0 12px 0', lineHeight: '1.5' }}>
                            <span style={{ color: '#2e7d32', fontWeight: 'bold' }}>#{idx + 1}</span> {ind ? ind.desc : p.theme}
                          </p>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }} className="radio-group-container">
                            {['TERLIHAT', 'MULAI BERKEMBANG', 'BELUM TERLIHAT'].map(st => (
                              <label key={st} style={{
                                flex: 1,
                                padding: '10px 4px',
                                textAlign: 'center',
                                borderRadius: '4px',
                                border: '1px solid #ddd',
                                background: currentStatus === st ? '#2e7d32' : '#fff',
                                color: currentStatus === st ? '#fff' : '#555',
                                fontSize: '12px',
                                cursor: 'pointer',
                                fontWeight: currentStatus === st ? 'bold' : 'normal',
                                transition: 'all 0.2s'
                              }}>
                                <input 
                                  type="radio" 
                                  name={`status_${mentee.id}_${p.id}`} 
                                  value={st}
                                  defaultChecked={currentStatus === st}
                                  style={{ display: 'none' }}
                                  onChange={(e) => {
                                    // Update UI visual secara instan
                                    const container = e.target.closest('.radio-group-container');
                                    const labels = container.querySelectorAll('label');
                                    labels.forEach(l => {
                                      l.style.background = '#fff';
                                      l.style.color = '#555';
                                      l.style.fontWeight = 'normal';
                                    });
                                    e.target.parentElement.style.background = '#2e7d32';
                                    e.target.parentElement.style.color = '#fff';
                                    e.target.parentElement.style.fontWeight = 'bold';
                                  }}
                                />
                                {st}
                              </label>
                            ))}
                          </div>
                          <textarea 
                            placeholder="Catatan untuk indikator ini (opsional)..." 
                            defaultValue={currentNote}
                            id={`note_${mentee.id}_${p.id}`}
                            style={{ ...styles.input, height: '50px', resize: 'vertical', marginTop: '12px', fontSize: '13px', marginBottom: '0' }}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <button 
                    onClick={(e) => {
                      const btn = e.target;
                      btn.disabled = true;
                      const originalText = btn.textContent;
                      btn.textContent = "Menyimpan...";
                      
                      const newReports = [];
                      
                      // Tanggal standar Indonesia: Bulan Evaluasi
                      const currentDate = new Date();
                      const bulanEval = currentDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

                      pertemuanInPeriod.forEach(p => {
                        const selectedRadio = document.querySelector(`input[name="status_${mentee.id}_${p.id}"]:checked`);
                        const statusVal = selectedRadio ? selectedRadio.value : 'TERLIHAT';
                        const ind = indikatorList.find(i => Number(i.pertId) === Number(p.id));
                        
                        // Ambil nilai catatan dari setiap textarea indikator
                        const noteVal = document.getElementById(`note_${mentee.id}_${p.id}`).value;

                        newReports.push({
                          timestamp: currentDate.toISOString(),
                          id: `REP-${Date.now()}-${mentee.id}-${p.id}`,
                          mentorId: currentUser.id,
                          muridId: mentee.id,
                          pertId: p.id, 
                          indikatorId: ind ? ind.id : `P${String(p.id).padStart(2,'0')}-I01`,
                          status: statusVal,
                          catatan: noteVal,
                          tepatWaktu: 'Ya',
                          bulan: bulanEval
                        });
                      });

                      // Update state UI lokal
                      setReports(prev => {
                        const filtered = prev.filter(r => !(r.mentorId === currentUser.id && r.muridId === mentee.id && pertemuanInPeriod.some(p => Number(p.id) === Number(r.pertId))));
                        return [...newReports, ...filtered];
                      });

                      // Kirim ke Spreadsheet
                      const saveAll = async () => {
                        for (const req of newReports) {
                          await sendToSheet('saveReport', req);
                        }
                        logActivity(currentUser.id, currentUser.role, 'Menyimpan Laporan Periode', mentee.id, `Periode ${selectedPeriodForReport}`);
                        showToast(`Laporan berhasil disimpan untuk ${mentee.name}`);
                        btn.disabled = false;
                        btn.textContent = originalText;
                      };
                      saveAll();
                    }}
                    style={{ ...styles.primaryBtn, padding: '12px', fontSize: '14px', marginTop: '10px' }}
                  >
                    Simpan Laporan {mentee.name}
                  </button>
                </div>
              );
            })()}
          </div>
        )}

        {/* ================= ORANG TUA DASHBOARD ================= */}
        {currentUser.role === 'ORTU' && currentView === 'ortu_dash' && (
          <div>
            <div style={styles.cardInfo}>
              <h3 style={{ margin: '0 0 4px 0', color: '#1b5e20' }}>Profil Mentoring Ananda</h3>
              <h2 style={{ margin: '4px 0', color: '#222' }}>{currentUser.student.name}</h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#555' }}>
                Kelas: <strong>{currentUser.student.class}</strong> | Mentor: <strong>{currentUser.student.mentorId}</strong>
              </p>
            </div>

            <h4 style={{ color: '#1b5e20', borderBottom: '2px solid #c8e6c9', paddingBottom: '4px' }}>
              Riwayat Laporan Periode
            </h4>

            {Array.from({ length: 8 }, (_, i) => i + 1).map(periodNum => {
              const periodId = `Periode-${periodNum}`;
              const pertemuanInPeriod = getPertemuanByPeriod(periodNum);
              
              const repsInPeriod = pertemuanInPeriod.map(p => 
                reports.find(r => r.muridId === currentUser.student.id && Number(r.pertId) === Number(p.id))
              ).filter(Boolean);

              const firstReport = repsInPeriod[0];
              const resp = responses.find(res => res.muridId === currentUser.student.id && res.pertId === periodId);

              return (
                <div key={periodNum} style={styles.cardPertemuan}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={styles.badgePertemuan}>Periode {periodNum}</span>
                    {/* Tampilkan Tanggal Dibuat jika ada */}
                    {firstReport && firstReport.timestamp && (
                      <span style={{ fontSize: '11px', color: '#1565C0', fontWeight: 'bold' }}>
                        Dilaporkan: {formatDate(firstReport.timestamp)}
                      </span>
                    )}
                  </div>
                  
                  <div style={{ marginTop: '12px' }}>
                    {pertemuanInPeriod.map((p, idx) => {
                      const ind = indikatorList.find(i => Number(i.pertId) === Number(p.id));
                      const rep = reports.find(r => r.muridId === currentUser.student.id && Number(r.pertId) === Number(p.id));
                      
                      return (
                        <div key={p.id} style={{ marginBottom: '10px', paddingBottom: '10px', borderBottom: idx < pertemuanInPeriod.length - 1 ? '1px solid #eee' : 'none' }}>
                          <p style={{ fontSize: '12px', color: '#555', margin: '0 0 4px 0' }}>
                            {ind ? ind.desc : p.theme}
                          </p>
                          <p style={{ fontSize: '12px', margin: 0 }}>
                            Status: <strong style={{ color: rep ? '#2e7d32' : '#9E9E9E' }}>{rep ? rep.status : 'Belum diisi mentor'}</strong>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  
                  {firstReport && firstReport.catatan && (
                    <p style={{ fontSize: '12px', background: '#f9f9f9', padding: '8px', borderRadius: '4px', borderLeft: '3px solid #2e7d32', marginTop: '8px' }}>
                      <em>Catatan Mentor: "{firstReport.catatan}"</em>
                    </p>
                  )}

                  <div style={{ marginTop: '12px', borderTop: '1px dashed #ddd', paddingTop: '8px' }}>
                    <p style={{ fontSize: '13px', fontWeight: 'bold', margin: '0 0 6px 0' }}>Respon Orang Tua:</p>
                    {resp ? (
                      <p style={{ fontSize: '13px', color: '#2e7d32', margin: 0 }}>✓ Telah merespon: "{resp.respons}"</p>
                    ) : (
                      <div>
                        <select id={`resp_opt_${periodNum}`} style={{ ...styles.input, marginBottom: '6px' }}>
                          <option>Saya sudah membaca laporan.</option>
                          <option>Kondisi di rumah sesuai dengan laporan.</option>
                          <option>Ada perkembangan positif.</option>
                          <option>Masih perlu pendampingan.</option>
                          <option>Saya ingin berdiskusi dengan mentor.</option>
                        </select>
                        <button 
                          onClick={() => {
                            const val = document.getElementById(`resp_opt_${periodNum}`).value;
                            const newResp = {
                              timestamp: new Date().toISOString(),
                              id: `RESP-${Date.now()}`,
                              muridId: currentUser.student.id,
                              pertId: periodId,
                              dibaca: 'Ya',
                              respons: val,
                              catatan: ''
                            };
                            setResponses(prev => [newResp, ...prev]);
                            sendToSheet('saveResponse', newResp);
                            logActivity(currentUser.id, currentUser.role, 'Kirim Respon Ortu', currentUser.student.id, periodId);
                            showToast("Respons Ayah/Bunda berhasil dikirim.");
                          }}
                          style={{ ...styles.primaryBtn, padding: '6px 12px', fontSize: '13px', opacity: firstReport ? 1 : 0.5 }}
                          disabled={!firstReport}
                        >
                          {firstReport ? 'Kirim Respon' : 'Menunggu Laporan Mentor'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ================= KEPALA SEKOLAH / WAKAKUR DASHBOARD ================= */}
        {(currentUser.role === 'WAKAKUR' || currentUser.role === 'KEPSEK') && (currentView === 'wakakur_dash' || currentView === 'kepsek_dash') && (
          <div>
            <div style={styles.cardInfo}>
              <h3 style={{ margin: '0 0 4px 0', color: '#1b5e20' }}>Dashboard Pemantauan Mutu Mentoring</h3>
              <p style={{ margin: 0, fontSize: '13px', color: '#444' }}>
                {currentUser.name} ({currentUser.group}) — {currentUser.role === 'WAKAKUR' ? 'Memantau dan memberikan evaluasi mentor.' : 'Memantau pelaksanaan laporan secara global.'}
              </p>
            </div>

            {/* Filter */}
            <div style={{ display: 'flex', gap: '8px', margin: '16px 0', flexWrap: 'wrap' }}>
              <select value={filterPeriod} onChange={(e) => setFilterPeriod(e.target.value)} style={styles.filterSelect}>
                <option value="ALL">Semua Periode</option>
                {Array.from({ length: 8 }, (_, i) => i + 1).map(p => <option key={p} value={p}>Periode {p}</option>)}
              </select>
            </div>

            {/* Rekap Tabel Mentor */}
            <h4 style={{ color: '#1b5e20', borderBottom: '2px solid #c8e6c9', paddingBottom: '4px' }}>
              Rekapitulasi Konsistensi Mentor & Evaluasi
            </h4>

            <div style={{ overflowX: 'auto' }}>
              <table style={styles.table}>
                <thead>
                  <tr style={{ background: '#2e7d32', color: '#fff', textAlign: 'left', fontSize: '13px' }}>
                    <th style={styles.th}>Mentor</th>
                    <th style={styles.th}>Kelompok</th>
                    <th style={styles.th}>Mentee</th>
                    <th style={styles.th}>Konsistensi Laporan</th>
                    <th style={styles.th}>Komunikasi Ortu</th>
                    <th style={styles.th}>Status Eval</th>
                    {currentUser.role === 'WAKAKUR' && <th style={styles.th}>Aksi Wakakur</th>}
                  </tr>
                </thead>
                <tbody>
                  {mentors.map(m => {
                    const konsistensiScore = calculateKonsistensiScore(m.id);
                    const komunikasiScore = calculateKomunikasiScore(m.id);
                    const evalRecord = evaluations.find(e => e.mentorId === m.id);
                    const isPublished = evalRecord && evalRecord.dilihat === 'DIPUBLIKASIKAN';

                    return (
                      <tr key={m.id} style={{ borderBottom: '1px solid #eee', fontSize: '13px' }}>
                        <td style={styles.td}><strong>{m.name}</strong></td>
                        <td style={styles.td}>{m.group}</td>
                        <td style={styles.td}>{getMenteeByMentor(m.id).length} siswa</td>
                        <td style={styles.td}>
                          <span style={{ fontWeight: 'bold', color: konsistensiScore > 70 ? '#2E7D32' : '#C62828' }}>
                            {konsistensiScore} / 100
                          </span>
                        </td>
                        <td style={styles.td}>
                          <span style={{ fontWeight: 'bold', color: komunikasiScore > 70 ? '#2E7D32' : '#C62828' }}>
                            {komunikasiScore} / 100
                          </span>
                        </td>
                        <td style={styles.td}>
                           {isPublished ? <span style={{color: '#2e7d32', fontWeight: 'bold'}}>Selesai</span> : <span style={{color: '#F9A825'}}>Belum</span>}
                        </td>
                        {/* HANYA WAKAKUR YANG BISA MEMBERIKAN EVALUASI */}
                        {currentUser.role === 'WAKAKUR' && (
                          <td style={styles.td}>
                            <button 
                              onClick={() => {
                                setEvalTargetMentor(m);
                                setEvalCatatan(evalRecord ? evalRecord.catatan : '');
                                setCurrentView('eval_form');
                              }}
                              style={{ ...styles.primaryBtn, padding: '4px 8px', fontSize: '12px' }}
                            >
                              {isPublished ? 'Edit Evaluasi' : 'Beri Evaluasi'}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= FORM EVALUASI HANYA UNTUK WAKAKUR ================= */}
        {currentUser.role === 'WAKAKUR' && currentView === 'eval_form' && evalTargetMentor && (
          <div>
            <button onClick={() => setCurrentView('wakakur_dash')} style={styles.secondaryBtn}>← Kembali</button>
            <div style={{...styles.cardInfo, marginTop: '12px'}}>
              <h3 style={{ margin: '0 0 4px 0', color: '#1b5e20' }}>Form Evaluasi Wakakur</h3>
              <p style={{ margin: 0, fontSize: '14px', color: '#444' }}>
                Mentor: <strong>{evalTargetMentor.name} ({evalTargetMentor.group})</strong>
              </p>
            </div>

            <div style={styles.cardPertemuan}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div style={{ background: '#f5f5f5', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>
                  <p style={{ fontSize: '12px', margin: '0 0 4px 0', color: '#666' }}>Skor Konsistensi</p>
                  <span style={{ fontSize: '24px', color: '#2e7d32', fontWeight: 'bold' }}>
                    {calculateKonsistensiScore(evalTargetMentor.id)}
                  </span>
                </div>
                <div style={{ background: '#f5f5f5', padding: '12px', borderRadius: '8px', textAlign: 'center' }}>
                  <p style={{ fontSize: '12px', margin: '0 0 4px 0', color: '#666' }}>Skor Komunikasi</p>
                  <span style={{ fontSize: '24px', color: '#2e7d32', fontWeight: 'bold' }}>
                    {calculateKomunikasiScore(evalTargetMentor.id)}
                  </span>
                </div>
              </div>
              <p style={{ fontSize: '11px', color: '#666', marginTop: '-8px', marginBottom: '16px', fontStyle: 'italic', lineHeight: '1.4' }}>
                *Konsistensi Laporan dihitung otomatis dari rasio laporan yang diisi terhadap jumlah mentee. <br/>
                *Komunikasi Ortu dihitung otomatis berdasarkan kedisiplinan mentor menyertakan catatan naratif pada laporan.
              </p>

              <label style={styles.label}>Catatan Khusus dari Wakakur untuk Mentor:</label>
              <textarea 
                value={evalCatatan}
                onChange={(e) => setEvalCatatan(e.target.value)}
                placeholder="Tuliskan apresiasi atau catatan bimbingan..."
                style={{ ...styles.input, height: '80px', resize: 'vertical' }}
              />

              <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                <button 
                  onClick={() => {
                    const score = calculateKonsistensiScore(evalTargetMentor.id);
                    const newEval = {
                      bulan: evalBulan,
                      mentorId: evalTargetMentor.id,
                      namaMentor: evalTargetMentor.name,
                      konsistensi: score,
                      catatan: evalCatatan,
                      status: 'DRAFT',
                      dilihat: 'Belum'
                    };
                    setEvaluations(prev => [newEval, ...prev.filter(e => e.mentorId !== evalTargetMentor.id)]);
                    sendToSheet('saveEvaluation', newEval);
                    logActivity(currentUser.id, currentUser.role, 'Simpan Draft Evaluasi', '', '', evalTargetMentor.id);
                    showToast("Evaluasi disimpan sebagai Draft.");
                    setCurrentView('wakakur_dash');
                  }}
                  style={{ ...styles.secondaryBtn, flex: 1 }}
                >
                  Simpan sebagai Draft
                </button>

                <button 
                  onClick={() => {
                    const score = calculateKonsistensiScore(evalTargetMentor.id);
                    const newEval = {
                      bulan: evalBulan,
                      mentorId: evalTargetMentor.id,
                      namaMentor: evalTargetMentor.name,
                      konsistensi: score,
                      catatan: evalCatatan,
                      status: 'DIPUBLIKASIKAN',
                      dilihat: 'DIPUBLIKASIKAN'
                    };
                    setEvaluations(prev => [newEval, ...prev.filter(e => e.mentorId !== evalTargetMentor.id)]);
                    sendToSheet('saveEvaluation', newEval);
                    logActivity(currentUser.id, currentUser.role, 'Publikasikan Evaluasi', '', '', evalTargetMentor.id);
                    showToast("Evaluasi berhasil dipublikasikan ke Mentor.");
                    setCurrentView('wakakur_dash');
                  }}
                  style={{ ...styles.primaryBtn, flex: 1 }}
                >
                  Publikasikan Sekarang
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {toast && <div style={{...styles.toast, background: toast.type === 'error' ? '#C62828' : '#2E7D32'}}>{toast.msg}</div>}
    </div>
  );
}

// Styling Modern Mobile-First & Nuansa Sekolah Islam
const styles = {
  loginContainer: {
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    background: 'linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%)',
    padding: '16px'
  },
  loginCard: {
    background: '#fff',
    padding: '24px',
    borderRadius: '12px',
    boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
    width: '100%',
    maxWidth: '400px',
    textAlign: 'center'
  },
  badgeSchool: {
    fontSize: '11px',
    fontWeight: 'bold',
    background: '#e8f5e9',
    color: '#2e7d32',
    padding: '4px 8px',
    borderRadius: '4px',
    display: 'inline-block',
    marginBottom: '8px'
  },
  loginTitle: {
    fontSize: '20px',
    color: '#1b5e20',
    margin: '4px 0'
  },
  loginSubtitle: {
    fontSize: '13px',
    color: '#666',
    marginBottom: '20px'
  },
  formGroup: {
    textAlign: 'left'
  },
  label: {
    fontSize: '13px',
    fontWeight: 'bold',
    color: '#333',
    display: 'block',
    marginBottom: '6px'
  },
  input: {
    width: '100%',
    padding: '10px',
    borderRadius: '6px',
    border: '1px solid #ccc',
    fontSize: '14px',
    boxSizing: 'border-box',
    marginBottom: '12px'
  },
  primaryBtn: {
    width: '100%',
    background: '#2E7D32',
    color: '#fff',
    border: 'none',
    padding: '10px',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  secondaryBtn: {
    background: '#f1f8e9',
    color: '#2e7d32',
    border: '1px solid #c8e6c9',
    padding: '8px 14px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  hintBox: {
    marginTop: '20px',
    background: '#f9f9f9',
    padding: '10px',
    borderRadius: '6px',
    textAlign: 'left'
  },
  hintTitle: {
    fontSize: '12px',
    fontWeight: 'bold',
    margin: '0 0 4px 0',
    color: '#333'
  },
  hintList: {
    margin: 0,
    paddingLeft: '16px',
    fontSize: '11px',
    color: '#555'
  },
  appContainer: {
    maxWidth: '600px',
    margin: '0 auto',
    minHeight: '100vh',
    background: '#f4f6f4',
    display: 'flex',
    flexDirection: 'column'
  },
  navbar: {
    background: '#fff',
    padding: '12px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #ddd'
  },
  logoutBtn: {
    background: '#ffebee',
    color: '#c62828',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '4px',
    fontSize: '12px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  mainContent: {
    padding: '16px',
    flex: 1
  },
  cardInfo: {
    background: '#fff',
    padding: '16px',
    borderRadius: '8px',
    marginBottom: '16px',
    borderLeft: '4px solid #2e7d32',
    boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
  },
  periodTabs: {
    display: 'flex',
    gap: '6px',
    overflowX: 'auto',
    paddingBottom: '8px',
    marginBottom: '16px'
  },
  periodTabBtn: {
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 'bold',
    cursor: 'pointer',
    borderWidth: '1px',
    borderStyle: 'solid',
    whiteSpace: 'nowrap'
  },
  gridContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  cardPertemuan: {
    background: '#fff',
    padding: '14px',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
    border: '1px solid #e0e0e0'
  },
  badgePertemuan: {
    fontSize: '11px',
    fontWeight: 'bold',
    background: '#e8f5e9',
    color: '#2e7d32',
    padding: '2px 6px',
    borderRadius: '4px'
  },
  menteeReportCard: {
    background: '#fff',
    padding: '14px',
    borderRadius: '8px',
    marginBottom: '12px',
    border: '1px solid #ddd'
  },
  filterSelect: {
    padding: '8px',
    borderRadius: '6px',
    border: '1px solid #ccc',
    fontSize: '13px',
    background: '#fff',
    flex: 1
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    background: '#fff',
    borderRadius: '8px',
    overflow: 'hidden'
  },
  th: {
    padding: '10px',
    fontSize: '12px',
    borderBottom: '1px solid #ddd'
  },
  td: {
    padding: '10px',
    fontSize: '12px',
    borderBottom: '1px solid #eee'
  },
  toast: {
    position: 'fixed',
    bottom: '20px',
    left: '50%',
    transform: 'translateX(-50%)',
    color: '#fff',
    padding: '10px 20px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: 'bold',
    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
    zIndex: 1000
  }
};