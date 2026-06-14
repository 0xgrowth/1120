package main

import (
	"log"
	"net/http"
)

func main() {
	initGame()

	// API endpoints
	http.HandleFunc("/api/state", stateHandler)
	http.HandleFunc("/api/question", questionHandler)
	http.HandleFunc("/api/answer", answerHandler)
	http.HandleFunc("/api/restart", restartHandler)
	http.HandleFunc("/api/leaderboard", leaderboardHandler)
	http.HandleFunc("/api/score", submitScoreHandler)

	// Serve static files from ./static
	fs := http.FileServer(http.Dir("./static"))
	http.Handle("/", fs)

	log.Println("Starting server on :8080")
	if err := http.ListenAndServe(":8080", nil); err != nil {
		log.Fatal(err)
	}
}