import { Trophy } from "lucide-react";

const SPORT_RECORDS = {
  cricket: [
    {
      scope: "Men's T20 International",
      title: "Highest individual score",
      value: "172 runs",
      holder: "Aaron Finch · Australia",
      date: "3 July 2018",
      detail: "Against Zimbabwe in Harare; 76 balls.",
      source: "T20I records",
      url: "https://en.wikipedia.org/wiki/List_of_Twenty20_International_cricket_records",
    },
    {
      scope: "Men's ODI",
      title: "Most career wickets",
      value: "534 wickets",
      holder: "Muttiah Muralitharan · Sri Lanka",
      date: "Career total completed 2 April 2011",
      detail: "His final ODI was the 2011 World Cup final against India.",
      source: "ODI records",
      url: "https://en.wikipedia.org/wiki/List_of_One_Day_International_cricket_records",
    },
    {
      scope: "Men's ODI",
      title: "Highest individual score",
      value: "264 runs",
      holder: "Rohit Sharma · India",
      date: "13 November 2014",
      detail: "Against Sri Lanka at Eden Gardens, Kolkata.",
      source: "ODI records",
      url: "https://en.wikipedia.org/wiki/List_of_One_Day_International_cricket_records",
    },
  ],
  football: [
    {
      scope: "Men's FIFA World Cup",
      title: "Most goals scored",
      value: "16 goals",
      holder: "Miroslav Klose · Germany",
      date: "Record reached 8 July 2014",
      detail: "Scored his 16th World Cup goal against Brazil in the semi-final.",
      source: "FIFA World Cup records",
      url: "https://www.fifa.com/tournaments/mens/worldcup/articles/records-most-goals-most-appearances",
    },
    {
      scope: "Men's FIFA World Cup",
      title: "Most appearances",
      value: "26 matches",
      holder: "Lionel Messi · Argentina",
      date: "18 December 2022",
      detail: "Set during the 2022 final against France.",
      source: "FIFA World Cup records",
      url: "https://www.fifa.com/tournaments/mens/worldcup/articles/records-most-goals-most-appearances",
    },
  ],
  basketball: [
    {
      scope: "NBA regular season",
      title: "Most points in one game",
      value: "100 points",
      holder: "Wilt Chamberlain · Philadelphia Warriors",
      date: "2 March 1962",
      detail: "Against the New York Knicks in Hershey, Pennsylvania.",
      source: "NBA history",
      url: "https://www.nba.com/news/history-nba-legend-wilt-chamberlain-100-point-game",
    },
    {
      scope: "NBA regular season",
      title: "Most assists in one game",
      value: "30 assists",
      holder: "Scott Skiles · Orlando Magic",
      date: "30 December 1990",
      detail: "Against the Denver Nuggets.",
      source: "NBA single-game records",
      url: "https://en.wikipedia.org/wiki/List_of_National_Basketball_Association_single-game_records",
    },
  ],
  tennis: [
    {
      scope: "Men's Grand Slam singles",
      title: "Most major titles",
      value: "24 titles",
      holder: "Novak Djokovic · Serbia",
      date: "Record reached 10 September 2023",
      detail: "Won the 2023 US Open final to claim his 24th major singles title.",
      source: "Men's Grand Slam records",
      url: "https://en.wikipedia.org/wiki/List_of_Grand_Slam_men%27s_singles_champions",
    },
    {
      scope: "Women's Grand Slam singles",
      title: "Most major titles",
      value: "24 titles",
      holder: "Margaret Court · Australia",
      date: "Record completed at the 1973 US Open",
      detail: "Her 24 major singles titles span the Amateur and Open eras.",
      source: "Women's Grand Slam records",
      url: "https://en.wikipedia.org/wiki/List_of_Grand_Slam_women%27s_singles_champions",
    },
  ],
  formula1: [
    {
      scope: "F1 World Championship",
      title: "Most Grand Prix wins",
      value: "105 wins",
      holder: "Lewis Hamilton · United Kingdom",
      date: "105th win · 28 July 2024",
      detail: "Belgian Grand Prix; career total may change with future races.",
      source: "F1 driver records",
      url: "https://en.wikipedia.org/wiki/List_of_Formula_One_driver_records",
    },
    {
      scope: "F1 World Championship",
      title: "Most pole positions",
      value: "104 poles",
      holder: "Lewis Hamilton · United Kingdom",
      date: "104th pole · 22 July 2023",
      detail: "Hungarian Grand Prix qualifying.",
      source: "F1 driver records",
      url: "https://en.wikipedia.org/wiki/List_of_Formula_One_driver_records",
    },
  ],
  badminton: [
    {
      scope: "Men's Olympic singles",
      title: "Most gold medals",
      value: "2 gold medals",
      holder: "Lin Dan · China",
      date: "Second gold · 5 August 2012",
      detail: "Won consecutive Olympic singles titles in 2008 and 2012.",
      source: "Olympic badminton records",
      url: "https://en.wikipedia.org/wiki/Badminton_at_the_Summer_Olympics",
    },
    {
      scope: "Men's BWF World Championships singles",
      title: "Most world titles",
      value: "5 titles",
      holder: "Lin Dan · China",
      date: "Fifth title · 11 August 2013",
      detail: "World champion in 2006, 2007, 2009, 2011, and 2013.",
      source: "BWF World Championships",
      url: "https://en.wikipedia.org/wiki/BWF_World_Championships",
    },
  ],
};

export default function SportRecords({ sport }) {
  const records = SPORT_RECORDS[sport];
  if (!records) return null;

  return (
    <section className="panel sport-record-panel" aria-label={`${sport} records`}>
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">ALL-TIME HIGHLIGHTS</div>
          <h2><Trophy size={19} /> Records &amp; record holders</h2>
        </div>
        <span className="tiny-label">SCOPE-LABELED</span>
      </div>
      <p className="panel-description">
        Curated competition records. Each card names its format and when the listed mark was achieved;
        career totals may change. Open a source to verify current standings.
      </p>
      <div className="sport-record-grid">
        {records.map((record) => (
          <article className="sport-record-card" key={`${record.scope}-${record.title}`}>
            <div className="sport-record-scope">{record.scope}</div>
            <h3>{record.title}</h3>
            <strong className="sport-record-value">{record.value}</strong>
            <b className="sport-record-holder">{record.holder}</b>
            <span className="sport-record-date">{record.date}</span>
            <p>{record.detail}</p>
            <a href={record.url} target="_blank" rel="noreferrer">
              Source: {record.source}
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
