const express = require("express");
const app = express();
const http = require("http").createServer(app);
const io = require("socket.io")(http);
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Dossier pour stocker les fichiers uploadés
const uploadFolder = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadFolder)) fs.mkdirSync(uploadFolder);

// Config multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadFolder),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

// Serve static files
app.use(express.static("public"));
app.use("/uploads", express.static(uploadFolder));

// Route upload fichier
app.post("/upload", upload.single("file"), (req, res) => {
  const { pseudo, canal } = req.body;
  if (!req.file) return res.json({ success: false });
  const fileUrl = "/uploads/" + req.file.filename;

  // Émettre le fichier à tous les clients du canal
  io.to(canal).emit("file", {
    canal,
    pseudo,
    fileName: req.file.originalname,
    fileUrl
  });

  res.json({ success: true });
});

// Socket.io
io.on("connection", socket => {

  // Rejoindre un canal
  socket.on("join", (canal, pseudo) => {
    socket.join(canal);
    io.to(canal).emit("message", {
      canal,
      pseudo: "Système",
      texte: `${pseudo} a rejoint le canal.`
    });
  });

  // Messages texte
  socket.on("message", data => {
    io.to(data.canal).emit("message", data);
  });

  // Appel vocal
  socket.on("voice-call-init", canal => {
    socket.to(canal).emit("voice-call-invite");
  });

  socket.on("voice-call-join", canal => {
    socket.to(canal).emit("voice-call-start", socket.id);
  });

  socket.on("voice-signal", data => {
    io.to(data.canal).emit("voice-signal", data);
  });

  socket.on("disconnect", () => {
    // Optionnel : tu peux ajouter notification de départ
  });
});

// Lancer le serveur
const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log(`Serveur sur http://localhost:${PORT}`));
