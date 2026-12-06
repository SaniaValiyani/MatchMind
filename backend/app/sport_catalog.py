from __future__ import annotations

from typing import Any


SPORTS: dict[str, dict[str, Any]] = {
    "football": {
        "name": "Football",
        "unit": "minute",
        "source": "OpenLigaDB",
        "source_status": "available on demand; community-maintained coverage",
        "data_notice": "Provider data may be delayed, incomplete, or incorrect; it is not an official feed.",
        "regulations": [
            {
                "title": "Stoppage time and abandoned matches",
                "summary": "The referee determines added time for delays such as substitutions, injuries, and reviews; play can continue beyond the announced minimum. If a match is abandoned, the competition regulations decide whether it is replayed, resumed, or settled another way.",
                "source": "IFAB Laws of the Game - Law 7",
                "url": "https://www.theifab.com/laws/latest/the-duration-of-the-match/",
            },
        ],
        "metrics": {
            "xg": "Expected goals estimate the chance quality of shots; they are not goals scored.",
            "xa": "Expected assists estimate the chance quality of passes leading to shots.",
            "possession": "Share of recorded match time a team controlled the ball.",
            "pass_accuracy": "Completed passes divided by attempted passes.",
            "ppda": "Opponent passes allowed per defensive action; a lower value often indicates more aggressive pressing.",
        },
        "events": {
            "goal": "A goal changes the score; importance depends on the scoreline and match time.",
            "red_card": "A dismissal reduces a team to fewer players and can change tactical options.",
            "lead_change": "A goal that changes which team is ahead.",
            "late_equalizer": "A goal that ties the score late in the match.",
            "penalty": "A penalty award creates a high-value scoring opportunity, but is not itself a goal.",
        },
        "terms": {
            "offside": ("A rule that can stop an attack when an attacker is too far forward as a teammate plays the ball.", "An attacker is penalized for being ahead of the second-last opponent when involved in active play at the pass.", "Offside position alone is not an offence; the attacker must become involved in active play."),
            "xg": ("A shot-quality estimate, not a promise that a goal will happen.", "Expected goals estimate the probability a shot becomes a goal based on similar chances.", "xG is a model-dependent shot probability; provider definitions and model calibration vary."),
            "pressing": ("Moving together to make it harder for the opponent to keep the ball.", "Coordinated pressure attempts to force a rushed pass, regain possession, or direct play into a trap.", "Pressing structures use triggers, cover shadows, and compactness to constrain progression."),
            "counter-press": ("Trying to win the ball back immediately after losing it.", "A short, coordinated transition press before the opponent can organize a counterattack.", "Counter-pressing targets the opponent's first transition actions; effectiveness depends on rest defense and spacing."),
            "low block": ("A team defending close to its own goal with many players behind the ball.", "A compact defensive shape that concedes territory to reduce space near goal.", "A low block prioritizes central compactness and forces attacks into lower-value wide areas."),
            "set piece": ("A restart such as a corner, free kick, or throw-in.", "A dead-ball situation where teams can use rehearsed attacking or defensive patterns.", "Set pieces create repeatable delivery and matchup structures after play is stopped."),
        },
    },
    "cricket": {
        "name": "Cricket",
        "unit": "over",
        "source": "Cricsheet historical replay",
        "source_status": "historical replay available; no live feed connected",
        "data_notice": "This app's cricket match is a simulated replay of historical Cricsheet deliveries, not live coverage.",
        "regulations": [
            {
                "title": "Duckworth-Lewis-Stern (DLS) method",
                "summary": "When weather reduces the available overs, DLS uses the batting resources available to calculate a revised target or par score; it is not a simple run-rate adjustment. Competition playing conditions set minimum overs and result procedures.",
                "source": "ICC DLS method",
                "url": "https://www.icc-cricket.com/about/cricket/rules-and-regulations/duckworth-lewis-stern",
            },
        ],
        "metrics": {
            "strike_rate": "Batter runs per 100 balls faced; context and sample size matter.",
            "economy": "A bowler's economy rate is the average runs conceded per over, based on six legal balls.",
            "required_rate": "Runs still needed per remaining over in a chase.",
            "dot_ball_rate": "Share of legal balls that score no batter or wide/no-ball runs.",
            "boundary_share": "Share of a batter's runs scored in fours and sixes.",
        },
        "events": {
            "wicket": "A dismissal changes the chase, especially with few wickets or balls remaining.",
            "boundary": "A four or six adds runs; its match importance depends on the chase situation.",
            "milestone": "A score or partnership threshold; it is descriptive, not automatically decisive.",
            "pressure_shift": "A change in required rate, wickets, or balls remaining can alter the chase difficulty.",
        },
        "terms": {
            "yorker": ("A delivery aimed at the batter's feet or the base of the stumps.", "A full delivery landing near the batter's toes or the base of the stumps.", "A yorker targets the blockhole to restrict swing and boundary options."),
            "googly": ("A leg-spinner's delivery that turns the opposite way from a usual leg break.", "A wrist-spin variation that turns into a right-handed batter rather than away.", "A wrong'un uses wrist position and release to disguise opposite-direction turn."),
            "powerplay": ("An early period when fielding restrictions apply.", "Overs with limits on how many fielders may be outside the inner circle.", "Powerplay fielding restrictions change boundary risk and scoring incentives."),
            "wicket": ("A batter is out; a team has ten wickets in a standard innings.", "A dismissal. Teams have ten wickets available in a standard innings.", "A dismissal and a scarce batting resource; impact depends on innings format, remaining wickets, and chase state."),
            "boundary": ("A four if the ball reaches the rope, or six if it clears it.", "A boundary scores four when the ball reaches the rope and six when it clears it without bouncing.", "Boundary classification depends on the ball reaching or clearing the boundary under the match's playing conditions."),
            "over": ("A set of up to six legal deliveries bowled from one end.", "An over consists of six legal balls; wides and no-balls do not count toward the six.", "An over is six valid deliveries from one end; illegal deliveries do not count toward its legal-ball quota."),
            "dot ball": ("A legal delivery that adds no runs.", "A legal ball on which no runs are scored.", "A legal delivery producing zero runs; extras and scoring conventions can affect classification."),
            "strike rate": ("How quickly a batter scores, measured as runs per 100 balls.", "Batter runs divided by balls faced, multiplied by 100.", "Strike rate is a pace metric; it must be interpreted by format, role, phase, and sample size."),
            "economy rate": ("The average runs a bowler gives away per over.", "Runs conceded per six legal deliveries.", "Economy is phase- and role-sensitive; wickets and control should be considered alongside it."),
            "dls": ("A method for adjusting targets when rain interrupts a limited-overs match.", "The Duckworth-Lewis-Stern method recalculates targets based on overs and wickets available.", "DLS models resources remaining; official target calculations depend on the governing competition."),
        },
    },
    "basketball": {
        "name": "Basketball",
        "unit": "quarter",
        "source": "BALLDONTLIE NBA API",
        "source_status": "requires BALLDONTLIE_API_KEY; free tier is limited to 5 requests/minute",
        "data_notice": "NBA game/player statistics beyond basic endpoints may require a paid plan.",
        "regulations": [
            {
                "title": "Overtime and game-clock adjustments",
                "summary": "Under NBA rules, a tie after regulation leads to a five-minute overtime; further periods follow if still tied. The clock stops and restarts at rule-defined points, and officials correct timing errors only through prescribed procedures. The adjustment depends on when the error occurred; other competitions may differ.",
                "source": "NBA Rule 5 - Scoring and Timing",
                "url": "https://official.nba.com/rule-no-5-scoring-and-timing/",
            },
        ],
        "metrics": {
            "true_shooting": "A scoring-efficiency estimate that accounts for field goals, three-pointers, and free throws.",
            "usage_rate": "Estimated share of team possessions a player finishes while on court.",
            "assist_turnover": "Assists divided by turnovers; it describes ball security and creation together.",
            "offensive_rating": "Estimated points produced per 100 possessions.",
            "rebound_rate": "Estimated share of available rebounds collected while on court.",
        },
        "events": {
            "three_pointer": "A made shot from beyond the three-point line.",
            "turnover": "A lost possession; importance rises when it leads to a transition chance.",
            "run": "A scoring burst measured over a fixed possession or time window.",
            "lead_change": "A scoring event that moves the opposing team ahead.",
            "foul_trouble": "Accumulated fouls can limit a player's minutes under league rules.",
        },
        "terms": {
            "pick and roll": ("One player sets a screen, then moves toward the basket while the ball-handler decides what to do.", "A ball screen followed by the screener rolling toward the rim or popping to space.", "The action forces a defensive coverage choice: switch, drop, hedge, blitz, or rotate."),
            "true shooting": ("A shooting-efficiency measure that includes free throws.", "True shooting percentage estimates points per shooting possession using field goals and free throws.", "TS% = points / (2 * (FGA + 0.44 * FTA)); the coefficient is an estimate."),
            "double-double": ("A player reaches 10 or more in two statistical categories.", "At least ten in two categories such as points, rebounds, or assists.", "A box-score milestone; it does not by itself establish efficiency or impact."),
            "and-one": ("A player scores while being fouled and gets one free throw.", "A made field goal plus a shooting foul yields a bonus free throw.", "The basket counts and the shooter receives one free throw under standard rules."),
            "fast break": ("A quick attack before the defense gets set.", "An early offense opportunity after a change of possession.", "Transition offense exploits numerical or positional advantage before the half-court defense is established."),
        },
    },
    "tennis": {
        "name": "Tennis",
        "unit": "set",
        "source": "TheSportsDB (limited free metadata)",
        "source_status": "free event/player metadata; reliable free live scores not verified",
        "data_notice": "TheSportsDB live scores are premium; verify public-use terms before connecting it.",
        "regulations": [
            {
                "title": "Tie-breaks and match tie-breaks",
                "summary": "A tie-break decides a set at the score specified by the event format. Some competitions use a match tie-break instead of a deciding set; its point target and procedure are tournament-specific.",
                "source": "ITF Rules of Tennis",
                "url": "https://www.itftennis.com/en/about-us/governance/rules-and-regulations/",
            },
        ],
        "metrics": {
            "first_serve_pct": "First serves made divided by first-serve attempts.",
            "break_points_converted": "Break points won divided by break-point opportunities.",
            "unforced_errors": "Errors not directly forced by the opponent, according to the scorer.",
            "winners": "Shots that win the point without the opponent returning them.",
            "hold_pct": "Service games won divided by service games played.",
        },
        "events": {
            "break_point": "The returner is one point from winning the opponent's service game.",
            "set_point": "A player is one point from winning the set.",
            "match_point": "A player is one point from winning the match.",
            "tiebreak": "A special scoring sequence used to decide a tied set under tournament rules.",
        },
        "terms": {
            "break point": ("A point where the returner could win the game.", "A return point that would win the game and break the server.", "A break point is a leverage state; converting it changes service-game control."),
            "unforced error": ("A mistake made without the opponent forcing it.", "A point-ending error judged not to have been forced by the opponent.", "Scoring is subjective; compare only within consistent providers and match contexts."),
            "hold": ("The server wins their service game.", "Winning a service game while serving.", "A hold preserves serve; its value depends on score state and return pressure."),
            "ace": ("A serve the opponent cannot touch.", "A legal serve that is not touched by the receiver and wins the point.", "An ace is an untouched service winner; let calls and service rules still apply."),
            "tiebreak": ("A special game used to decide a tied set.", "A first-to-points sequence with required margin, subject to event rules.", "Tiebreak format varies by competition, especially in final sets."),
        },
    },
    "formula1": {
        "name": "Formula 1",
        "unit": "lap",
        "source": "OpenF1 historical API",
        "source_status": "historical sessions since 2023; free tier is personal-use, live is paid",
        "data_notice": "OpenF1 requests that other use cases contact them; public deployment needs permission.",
        "regulations": [
            {
                "title": "Red flags and race classification",
                "summary": "A red flag suspends a session and drivers must follow race-control instructions. If a race cannot resume, classification is determined under the applicable Sporting Regulations using the specified timing and lap-count procedure; restart details depend on the circumstances.",
                "source": "FIA Formula One regulations",
                "url": "https://www.fia.com/regulation/category/110",
            },
        ],
        "metrics": {
            "lap_delta": "Difference between a driver's lap time and a selected comparison lap.",
            "sector_time": "Time taken to complete one of the circuit's three sectors.",
            "pit_loss": "Time lost entering, stopping in, and rejoining from the pit lane.",
            "stint": "A sequence of laps on one tyre set between pit stops.",
            "degradation": "Change in tyre performance over a stint; traffic and conditions also affect lap times.",
        },
        "events": {
            "overtake": "A position change on track; timing, tyres, and traffic provide context.",
            "pit_stop": "A stop to change tyres or repair the car.",
            "safety_car": "A neutralization that compresses gaps and changes pit-stop costs.",
            "retirement": "A driver stops participating in the session.",
            "fastest_lap": "The quickest lap recorded in the session under the provider's timing data.",
        },
        "terms": {
            "drs": ("A system that can reduce drag on designated parts of the track.", "The Drag Reduction System opens a rear-wing flap in permitted zones when eligibility conditions are met.", "DRS changes aerodynamic drag; availability depends on race-control status and event rules."),
            "undercut": ("Pitting before a rival and using fresh tyres to gain time.", "An early stop aims to use fresh tyres and an out-lap to get ahead after the rival pits.", "Undercut effectiveness depends on tyre warm-up, traffic, pit loss, and degradation."),
            "overcut": ("Staying out longer than a rival to gain time before pitting.", "A later stop attempts to exploit clear air or tyre behavior to emerge ahead.", "Overcut value depends on relative pace, traffic, tyre state, and pit-window constraints."),
            "delta": ("The time difference between two laps or references.", "A signed time gap relative to a reference lap, driver, or target.", "A delta is meaningful only with matching session, track conditions, and timing basis."),
            "safety car": ("A track-safety vehicle that slows the field and bunches cars together.", "A neutralization that controls speed and closes gaps while hazards are cleared.", "Safety-car periods alter gap and pit-loss economics; they do not erase all strategy constraints."),
        },
    },
    "badminton": {
        "name": "Badminton",
        "unit": "game",
        "source": "No verified public free developer API",
        "source_status": "BWF Match Centre is public, but no documented public developer API was found",
        "data_notice": "No live feed is connected. Do not scrape BWF pages or treat sample data as live.",
        "regulations": [
            {
                "title": "Suspension of play and resumption",
                "summary": "The umpire may suspend play for circumstances outside the players' control or other exceptional conditions. The score and service situation are recorded so play can resume from the correct state; officials apply the Laws and event regulations to delays and restart procedures.",
                "source": "BWF Statutes - Laws of Badminton",
                "url": "https://corporate.bwfbadminton.com/statutes/",
            },
        ],
        "metrics": {
            "winners": "Attacks that win the rally without a return.",
            "unforced_errors": "Errors not directly forced by the opponent, according to the scorer.",
            "rally_length": "Number of shots or strokes in a rally; scoring conventions may vary.",
            "serve_points_won": "Points won by the serving side after serving.",
            "smash_success": "Share of smashes that directly win the rally or create a winning reply, if tracked.",
        },
        "events": {
            "game_point": "A player or pair is one rally from winning the game.",
            "match_point": "A player or pair is one rally from winning the match.",
            "rally_run": "Several consecutive points can shift score pressure.",
            "deciding_game": "The final game of a match when the score is tied in games.",
            "challenge": "A review request where event rules and available technology permit it.",
        },
        "terms": {
            "clear": ("A high shot sent deep toward the back of the opponent's court.", "A deep trajectory intended to move the opponent to the rear court.", "A clear can be attacking or defensive depending on height, length, and recovery."),
            "smash": ("A fast downward attacking shot.", "An overhead stroke hit steeply downward to pressure the defense.", "A smash's value depends on placement, pace, opponent balance, and follow-up coverage."),
            "drop shot": ("A soft shot that lands close to the net.", "A shot hit from the rear court that falls short into the opponent's forecourt.", "A drop shot changes the opponent's movement and is most effective when disguised."),
            "rally": ("A sequence of shots until a point ends.", "The exchange of strokes after a serve until the shuttle is no longer in play.", "Rally length can describe workload but does not independently measure point quality."),
            "net kill": ("A quick downward attack near the net.", "A steep interception of a loose net reply to end the rally.", "Net kills exploit a high or loose reply; contact and service rules still apply."),
        },
    },
    "kabaddi": {
        "name": "Kabaddi",
        "unit": "raid",
        "source": "Local sample replay",
        "source_status": "fictional replay only; no match feed connected",
        "data_notice": "Sample events are fictional and do not represent a real Kabaddi match.",
        "regulations": [
            {
                "title": "Raid, scoring, and match format",
                "summary": "A common standard format has seven players per side and raids limited to 30 seconds; points come from successful raids and tackles, with bonus and all-out rules. Match length, tie-breaks, and some scoring details vary by competition.",
                "source": "Asian Kabaddi Federation - Kabaddi Rules",
                "url": "https://asiankabaddi.org/rules/",
            },
        ],
        "metrics": {
            "raid_points": "Points earned by a raider from a successful raid, including eligible bonus points.",
            "successful_raids": "Raids that result in the raider returning safely with at least one point.",
            "tackle_points": "Points defenders earn by stopping a raider from returning safely.",
            "all_outs": "Times a team scores an all-out under the competition's rules.",
        },
        "events": {
            "successful_raid": "A raider returns safely after scoring against defenders.",
            "successful_tackle": "Defenders stop the raider from returning to their half.",
            "all_out": "A team eliminates the opposing side's active players and receives the format's all-out points.",
            "bonus_point": "A bonus-line condition is met, subject to the competition's rules.",
        },
        "terms": {
            "raid": ("A turn where one player enters the other team's half to score and return safely.", "A raider attempts to tag defenders or earn an eligible bonus before returning within the raid limit.", "Raid value depends on tags, bonus eligibility, safe return, and the competition's raid-clock rules."),
            "cant": ("The raider's continuous chant during a raid.", "A continuous vocalization traditionally required during a raid; officials apply the competition's rule wording.", "A raid-validity requirement whose application follows the governing competition rules."),
            "all out": ("When all active players on one side are put out and the other team receives extra points.", "An all-out occurs when all opposing active players are out; the awarded points and revival process are format-specific.", "A team event that changes both score and lineup state under the competition's revival rules."),
            "bonus line": ("A line a raider may cross to earn a bonus in eligible situations.", "A bonus point depends on the raider crossing the bonus line while the required number of defenders are on court.", "Bonus eligibility is conditional on court position, active defenders, and the competition rule set."),
            "super tackle": ("A tackle made by a small defending group that may earn extra points.", "Some formats award additional points when a reduced defense tackles the raider.", "The threshold and award are competition-specific; verify the event regulations."),
        },
    },
}


def get_sport(sport: str) -> dict[str, Any]:
    profile = SPORTS.get(sport.lower())
    if profile is None:
        raise KeyError(sport)
    return profile


def public_profile(sport: str) -> dict[str, Any]:
    profile = get_sport(sport)
    return {
        "id": sport,
        "name": profile["name"],
        "unit": profile["unit"],
        "source": profile["source"],
        "source_status": profile["source_status"],
        "data_notice": profile["data_notice"],
        "events": profile["events"],
        "regulations": profile["regulations"],
        "metrics": profile["metrics"],
        "terms": sorted(profile["terms"]),
    }
