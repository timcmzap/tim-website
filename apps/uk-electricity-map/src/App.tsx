import ContentArticle from './components/ContentArticle';
import MapStage from './components/MapStage';
import './styles.css';

/** Page shell. The article does not depend on the map, and renders without WebGL. */
export default function App() {
  return (
    <main className="uem">
      <header className="uem-hero">
        <h1>How UK business electricity works</h1>
        <p className="lead">One landscape, two layers. The physical layer follows power from a wind farm to a factory. The commercial layer follows the money back.</p>
      </header>
      <MapStage />
      <ContentArticle />
    </main>
  );
}
