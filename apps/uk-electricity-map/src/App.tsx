import MapStage from './components/MapStage';
import './styles.css';

/** Page shell. The reading happens inside the map; MapStage offers the words where it cannot run. */
export default function App() {
  return (
    <main className="uem">
      <header className="uem-hero">
        <h1>How UK business electricity works</h1>
        <p className="lead">One landscape, three layers. Follow the power from a wind farm to a factory, follow the meter data to Elexon, then follow the money back.</p>
      </header>
      <MapStage />
    </main>
  );
}
