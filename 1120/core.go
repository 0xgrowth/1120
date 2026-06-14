package main

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"os"
	"sort"
	"strings"
	"sync"
	"time"
)

type Player struct {
	Name   string `json:"name"`
	HP     int    `json:"hp"`
	MaxHP  int    `json:"maxHp"`
	Attack int    `json:"attack"`
	XP     int    `json:"xp"`
	Level  int    `json:"level"`
}

type Monster struct {
	Name   string `json:"name"`
	HP     int    `json:"hp"`
	Attack int    `json:"attack"`
}

type Question struct {
	Japanese string `json:"japanese"`
	Answer   string `json:"answer"`
}

var (
	mu        sync.Mutex
	player    Player
	monster   Monster
	questions []Question
	leaderboardFile = "leaderboard.json"
	leaderboard     []Score
)

type Score struct {
	Name  string `json:"name"`
	Score int    `json:"score"`
	Time  int64  `json:"time"`
}

func initGame() {
	rand.Seed(time.Now().UnixNano())

	player = Player{Name: "Hero", HP: 30, MaxHP: 30, Attack: 6, XP: 0, Level: 1}
	monster = Monster{Name: "Slime", HP: 20, Attack: 3}

	questions = []Question{
		{Japanese: "あ", Answer: "a"},
		{Japanese: "い", Answer: "i"},
		{Japanese: "う", Answer: "u"},
		{Japanese: "え", Answer: "e"},
		{Japanese: "お", Answer: "o"},
		{Japanese: "か", Answer: "ka"},
		{Japanese: "き", Answer: "ki"},
		{Japanese: "く", Answer: "ku"},
	}

	// load leaderboard from disk
	loadLeaderboard()
}

func stateHandler(w http.ResponseWriter, r *http.Request) {
	mu.Lock()
	defer mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"player": player, "monster": monster})
}

func questionHandler(w http.ResponseWriter, r *http.Request) {
	mu.Lock()
	defer mu.Unlock()
	q := questions[rand.Intn(len(questions))]
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(q)
}

func answerHandler(w http.ResponseWriter, r *http.Request) {
	type req struct {
		Japanese string `json:"japanese"`
		Answer   string `json:"answer"`
	}

	var rq req
	if err := json.NewDecoder(r.Body).Decode(&rq); err != nil {
		http.Error(w, "invalid request", http.StatusBadRequest)
		return
	}

	mu.Lock()
	defer mu.Unlock()

	// find matching question (by Japanese) to get correct answer
	correct := ""
	for _, q := range questions {
		if q.Japanese == rq.Japanese {
			correct = q.Answer
			break
		}
	}

	given := strings.TrimSpace(strings.ToLower(rq.Answer))
	res := map[string]interface{}{"correct": false}

	if given != "" && given == strings.ToLower(correct) {
		monster.HP -= player.Attack
		res["correct"] = true
		res["message"] = "Correct! You hit the monster."
	} else {
		player.HP -= monster.Attack
		res["message"] = "Wrong! The monster hits you."
	}

	if monster.HP <= 0 {
		res["message"] = "You defeated the monster!"
	}
	if player.HP <= 0 {
		res["message"] = "You were defeated..."
	}

	res["player"] = player
	res["monster"] = monster

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(res)
}

func restartHandler(w http.ResponseWriter, r *http.Request) {
	mu.Lock()
	defer mu.Unlock()
	initGame()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"status": "ok", "message": "game restarted"})
}

func loadLeaderboard() {
	data, err := os.ReadFile(leaderboardFile)
	if err != nil {
		leaderboard = []Score{}
		return
	}
	var list []Score
	if err := json.Unmarshal(data, &list); err != nil {
		leaderboard = []Score{}
		return
	}
	leaderboard = list
}

func saveLeaderboard() {
	data, _ := json.MarshalIndent(leaderboard, "", "  ")
	_ = os.WriteFile(leaderboardFile, data, 0644)
}

func leaderboardHandler(w http.ResponseWriter, r *http.Request) {
	mu.Lock()
	defer mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(leaderboard)
}

func submitScoreHandler(w http.ResponseWriter, r *http.Request) {
	type req struct{
		Name string `json:"name"`
		Score int   `json:"score"`
	}
	var rq req
	if err := json.NewDecoder(r.Body).Decode(&rq); err != nil {
		http.Error(w, "invalid request", http.StatusBadRequest)
		return
	}

	mu.Lock()
	defer mu.Unlock()

	s := Score{Name: rq.Name, Score: rq.Score, Time: time.Now().Unix()}
	leaderboard = append(leaderboard, s)
	sort.SliceStable(leaderboard, func(i, j int) bool { return leaderboard[i].Score > leaderboard[j].Score })
	if len(leaderboard) > 10 { leaderboard = leaderboard[:10] }
	saveLeaderboard()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(leaderboard)
}
