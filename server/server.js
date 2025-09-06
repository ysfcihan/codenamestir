
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Static dosyaları serve et
app.use(express.static('public'));

const words = [
    // Hayvanlar
    'ASLAN', 'KAPLAN', 'FİL', 'ZEBRA', 'ZÜRAFİL', 'MAYMUN', 'AYI', 'KURT', 'KÖPEK', 'KEDİ',
    'KARTAL', 'KÖPEK BALIGI', 'YUNUS', 'BALINA', 'PENGUEN', 'FLAMINGO', 'PAPAĞAN', 'KARINCA', 'ARI', 'KELEBEK',
    
    // Nesneler
    'MASA', 'SANDALYE', 'LAMBA', 'AYNA', 'SAAT', 'KİTAP', 'KALEM', 'DEFTER', 'GÖZLÜK', 'ŞAPKA',
    'AYAKKABI', 'ÇANTA', 'TELEFON', 'BİLGİSAYAR', 'TELEVİZYON', 'BUZDOLABI', 'FIRINTA', 'MİKRODALGA', 'ÇAYDANLIK', 'TABAK',
    
    // Doğa
    'GÜNEŞ', 'AY', 'YILDIZ', 'BULUT', 'YAĞMUR', 'KAR', 'RÜZGAR', 'GÖKKUŞAĞİ', 'ŞIMŞEK', 'GÖKGÜRÜLTÜ',
    'AĞAÇ', 'ÇİÇEK', 'YAPRAK', 'KÖK', 'DAL', 'MEYVE', 'SEBZE', 'TOHUM', 'TOPRAK', 'SU',
    
    // Meslekler
    'DOKTOR', 'HEMŞİRE', 'ÖĞRETMEN', 'POLİS', 'İTFAİYECİ', 'AŞÇI', 'GARSON', 'BERBER', 'TERZİ', 'BOYACI',
    'MİMAR', 'MÜHENDİS', 'AVUKAT', 'HAKIM', 'PİLOT', 'KAPTAN', 'ŞARKICI', 'DANSÇI', 'RESSAM', 'HEYKELTIRAŞ',
    
    // Spor
    'FUTBOL', 'BASKETBOL', 'VOLEYBOL', 'TENİS', 'YÜZME', 'KOŞU', 'BİSİKLET', 'KAYAK', 'BOKS', 'GÜREŞ',
    'JİMNASTİK', 'ATLETİZM', 'HALTER', 'GOLF', 'BEYZBOL', 'HOKEİ', 'BADMINTON', 'PİNG PONG', 'DART', 'OKÇULUK',
    
    // Renkler ve Şekiller
    'KIRMIZI', 'MAVİ', 'YEŞİL', 'SARI', 'MOR', 'TURUNCU', 'PEMBE', 'SİYAH', 'BEYAZ', 'GRİ',
    'DAİRE', 'KARE', 'ÜÇGEN', 'DÖRTGEN', 'OVAL', 'YILDIZ', 'KALP', 'ELMAS', 'ÇIZGI', 'NOKTA',
    
    // Yiyecekler
    'EKMEK', 'PEYNIR', 'YUMURTA', 'SÜT', 'YOĞURT', 'TEREYAĞI', 'BAL', 'REÇEL', 'ÇAY', 'KAHVE',
    'ELMA', 'ARMUT', 'MUZ', 'ÜZÜM', 'ÇİLEK', 'KARPUZ', 'KAVUN', 'ŞEFTALI', 'KİRAZ', 'KAYISI',
    
    // Ulaşım
    'ARABA', 'OTOBÜS', 'TREN', 'UÇAK', 'GEMİ', 'BİSİKLET', 'MOTOSİKLET', 'TAKSİ', 'MİNİBÜS', 'KAMYON',
    'METRO', 'TRAMVAY', 'FÜZE', 'BALON', 'HELİKOPTER', 'ROKET', 'KAYIK', 'YELKENLI', 'PATEN', 'SCOOTER'
];

// Oyun odaları
const rooms = new Map();

function shuffleArray(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function createNewGame() {
    // 25 rastgele kelime seç
    const shuffled = shuffleArray(words);
    const gameWords = shuffled.slice(0, 25);
    
    // Oyun anahtarını oluştur
    const gameKey = Array(25).fill('neutral');
    
    // 9 kırmızı, 8 mavi, 1 suikastçı
    for (let i = 0; i < 9; i++) gameKey[i] = 'red';
    for (let i = 9; i < 17; i++) gameKey[i] = 'blue';
    gameKey[17] = 'assassin';
    
    // Anahtarı karıştır
    shuffleArray(gameKey);
    
    return {
        words: gameWords,
        key: gameKey,
        revealed: Array(25).fill(false),
        redScore: 9,
        blueScore: 8,
        currentTeam: 'red',
        gameOver: false,
        winner: null,
        players: new Map(),
        messages: []
    };
}

io.on('connection', (socket) => {
    console.log('Yeni oyuncu bağlandı:', socket.id);
    
    socket.on('join-room', (data) => {
        const { roomCode, playerName, team, role } = data;
        
        if (!rooms.has(roomCode)) {
            rooms.set(roomCode, createNewGame());
        }
        
        const room = rooms.get(roomCode);
        
        // Oyuncuyu odaya ekle
        room.players.set(socket.id, {
            name: playerName,
            team: team,
            role: role // 'agent' veya 'spymaster'
        });
        
        socket.join(roomCode);
        socket.roomCode = roomCode;
        
        // Oyun durumunu gönder
        socket.emit('game-state', {
            words: room.words,
            revealed: room.revealed,
            redScore: room.redScore,
            blueScore: room.blueScore,
            currentTeam: room.currentTeam,
            gameOver: room.gameOver,
            winner: room.winner,
            players: Array.from(room.players.values()),
            messages: room.messages,
            key: room.players.get(socket.id).role === 'spymaster' ? room.key : null
        });
        
        // Diğer oyunculara bildir
        socket.to(roomCode).emit('player-joined', {
            player: room.players.get(socket.id),
            players: Array.from(room.players.values())
        });
        
        console.log(`${playerName} ${roomCode} odasına katıldı`);
    });
    
    socket.on('reveal-card', (cardIndex) => {
        const roomCode = socket.roomCode;
        if (!roomCode || !rooms.has(roomCode)) return;
        
        const room = rooms.get(roomCode);
        const player = room.players.get(socket.id);
        
        // Sadece ajanlar kart açabilir
        if (player.role !== 'agent' || room.gameOver || room.revealed[cardIndex]) return;
        
        room.revealed[cardIndex] = true;
        const cardType = room.key[cardIndex];
        
        // Suikastçı kartı
        if (cardType === 'assassin') {
            room.gameOver = true;
            room.winner = room.currentTeam === 'red' ? 'blue' : 'red';
        }
        // Kırmızı kart
        else if (cardType === 'red') {
            room.redScore--;
            if (room.redScore === 0) {
                room.gameOver = true;
                room.winner = 'red';
            } else if (room.currentTeam !== 'red') {
                room.currentTeam = 'red';
            }
        }
        // Mavi kart
        else if (cardType === 'blue') {
            room.blueScore--;
            if (room.blueScore === 0) {
                room.gameOver = true;
                room.winner = 'blue';
            } else if (room.currentTeam !== 'blue') {
                room.currentTeam = 'blue';
            }
        }
        // Nötr kart - takım değiştir
        else {
            room.currentTeam = room.currentTeam === 'red' ? 'blue' : 'red';
        }
        
        // Oyun durumunu tüm oyunculara gönder
        io.to(roomCode).emit('game-state', {
            words: room.words,
            revealed: room.revealed,
            redScore: room.redScore,
            blueScore: room.blueScore,
            currentTeam: room.currentTeam,
            gameOver: room.gameOver,
            winner: room.winner,
            players: Array.from(room.players.values()),
            messages: room.messages
        });
        
        // Spymaster'lara anahtar gönder
        room.players.forEach((playerData, socketId) => {
            if (playerData.role === 'spymaster') {
                io.to(socketId).emit('spymaster-key', room.key);
            }
        });
    });
    
    socket.on('new-game', () => {
        const roomCode = socket.roomCode;
        if (!roomCode || !rooms.has(roomCode)) return;
        
        const room = rooms.get(roomCode);
        const newGame = createNewGame();
        
        // Oyuncuları koru
        newGame.players = room.players;
        rooms.set(roomCode, newGame);
        
        // Tüm oyunculara yeni oyun durumu
        io.to(roomCode).emit('game-state', {
            words: newGame.words,
            revealed: newGame.revealed,
            redScore: newGame.redScore,
            blueScore: newGame.blueScore,
            currentTeam: newGame.currentTeam,
            gameOver: newGame.gameOver,
            winner: newGame.winner,
            players: Array.from(newGame.players.values()),
            messages: newGame.messages
        });
        
        // Spymaster'lara yeni anahtar
        newGame.players.forEach((playerData, socketId) => {
            if (playerData.role === 'spymaster') {
                io.to(socketId).emit('spymaster-key', newGame.key);
            }
        });
    });
    
    socket.on('send-message', (message) => {
        const roomCode = socket.roomCode;
        if (!roomCode || !rooms.has(roomCode)) return;
        
        const room = rooms.get(roomCode);
        const player = room.players.get(socket.id);
        
        const chatMessage = {
            player: player.name,
            team: player.team,
            role: player.role,
            message: message,
            timestamp: Date.now()
        };
        
        room.messages.push(chatMessage);
        
        // Son 50 mesajı tut
        if (room.messages.length > 50) {
            room.messages = room.messages.slice(-50);
        }
        
        io.to(roomCode).emit('new-message', chatMessage);
    });
    
    socket.on('switch-turn', () => {
        const roomCode = socket.roomCode;
        if (!roomCode || !rooms.has(roomCode)) return;
        
        const room = rooms.get(roomCode);
        const player = room.players.get(socket.id);
        
        // Sadece spymaster sıra değiştirebilir
        if (player.role === 'spymaster') {
            room.currentTeam = room.currentTeam === 'red' ? 'blue' : 'red';
            
            io.to(roomCode).emit('game-state', {
                words: room.words,
                revealed: room.revealed,
                redScore: room.redScore,
                blueScore: room.blueScore,
                currentTeam: room.currentTeam,
                gameOver: room.gameOver,
                winner: room.winner,
                players: Array.from(room.players.values()),
                messages: room.messages
            });
        }
    });
    
    socket.on('disconnect', () => {
        const roomCode = socket.roomCode;
        if (roomCode && rooms.has(roomCode)) {
            const room = rooms.get(roomCode);
            const player = room.players.get(socket.id);
            
            room.players.delete(socket.id);
            
            if (player) {
                socket.to(roomCode).emit('player-left', {
                    player: player,
                    players: Array.from(room.players.values())
                });
            }
            
            // Oda boşsa sil
            if (room.players.size === 0) {
                rooms.delete(roomCode);
                console.log(`Oda ${roomCode} silindi`);
            }
        }
        
        console.log('Oyuncu ayrıldı:', socket.id);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 Server ${PORT} portunda çalışıyor`);
    console.log(`🌐 Tarayıcıda http://localhost:${PORT} adresini aç`);
});