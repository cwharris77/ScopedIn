# Task
Analyze this user's task completion data. Compare expected vs actual times. Identify patterns and give them ONE primary recommendation they can act on this week.

# Context
- **Overall accuracy**: {{overall_accuracy}}% (per-task; over and under both count as error)
- **Accuracy by project**: {{accuracy_by_project}}
- **Accuracy by tag**: {{accuracy_by_tag}}
- **Trend**: {{trend_summary}}
- **Active goals**: {{active_goals}}
- **Recent milestones**: {{recent_milestones}}

# Raw Task Data (last 10 completed)
```json
{{task_data_json}}
```

# Instructions
1. Reference their goals if set (e.g. "You're 3% from your 85% target")
2. Call out specific wins (e.g. "Project X: 92% — your best")
3. Identify one pattern (e.g. always over on coding, under on meetings)
4. When tasks have completionNotes (e.g. "interruptions", "took longer than expected", "hit a snag"), use them to explain why estimates went off and surface patterns (e.g. "When you noted 'interruptions', tasks ran 40% over — consider blocking focus time")
5. Give exactly ONE primary recommendation for this week
6. Keep insights and recommendations concrete and data-driven
