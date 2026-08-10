import ContentArticle from './components/ContentArticle';
import MapStage from './components/MapStage';
import './styles.css';

/**
 * Page shell. The 3D canvas mounts above the article in a later build step;
 * the article below is deliberately independent of it and renders whether or
 * not WebGL exists.
 */
export default function App() {
  return (
    <main className="uem">
      <header className="uem-hero">
        <div className="uem-hero__inner">
          <p className="eyebrow">Interactive explainer</p>
          <h1>How UK business electricity works</h1>
          <p className="lead">
            From a turbine in the North Sea to a line on an invoice — and the same
            journey travelled backwards by the money. An interactive map of the
            physical and commercial chains, for anyone new to the energy industry.
          </p>
        </div>
      </header>

      <MapStage />

      <ContentArticle />
    </main>
  );
}
