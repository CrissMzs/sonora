# Nøise — recommendation engine v2

## Design
The catalogue is indexed once per catalogue generation/download metadata revision. The sparse index holds track IDs, normalized credited artists, album IDs and genre tags; no audio, covers or lyrics are copied into the index. Artist collaboration edges come from shared track credits. Genre pairs are learned only from repeated catalogue co-occurrence, with incompatible known genre families excluded. Broad labels such as latin and pop latino are not proof of artist similarity. Albums contribute to an artist profile once, rather than once per track. No remote API or additional AI calls are required.

The three policies use a common candidate/sequence pipeline but different eligibility and scoring:

| Policy | Anchor | Main ranking signals | Constraints |
| --- | --- | --- | --- |
| Flow | Personal history/favorites, then recent session | Artist and genre taste, recent listening, occasional discovery | Compatible consecutive genre transitions; no random unrelated fallback |
| Automatic radio | Original track; recent queue context; last track at exhaustion | Track style, artist discography, collaborations, recent context | Higher artistic and genre settings restrict eligibility; flexible 0/0/0 admits eligible catalogue; no unrelated padding at default |
| DJ | User prompt, explicit artist/album/genre and fixed reference track where relevant | Direct matches, verified collaborations, album genre profiles, specific subgenres, bounded related-artist exploration | Explicit album and exclusive artist requests remain scoped. Node freedom controls traversal depth and related selection; AI hints cannot bypass explicit restrictions |

The DJ's similar-current command uses its own tuning. Personal ranking commands retain their original purpose. The current playback queue and playability filters remain authoritative; excluded or hidden tracks cannot be reintroduced by the index.

## Re-ranking and defaults
Ranking is followed by bounded greedy re-ranking for continuity, album/artist repetition, and discovery. Compatible alternatives are retained even in libraries dominated by another genre. The shared index uses a WeakMap keyed by the stable metadata array, with a bounded genre-pair memo. App integration avoids an additional DJ pre-ranking pass. Flow uses a discovery opportunity approximately every five tracks where a suitable unheard track exists. Automatic radio keeps its existing defaults: artist 60, genre 65, continuity 70, variety 65, discovery 40. DJ keeps node freedom 65, continuity 75, variety 50, discovery 30.

## Operational limits
Genre and artist connections are derived from local metadata and credits. No claim of audio similarity, real-life friendship, or Spotify's proprietary recommendations is made. Missing metadata reduces confidence; strict modes may return a shorter batch rather than inventing relevance. The browser still performs ranking on the main thread. The existing progressive queue UI remains unchanged. Device performance, real catalogue quality, and audio behavior need separate validation on iOS.

## Validation
Run `npm run test:recommendations`. Regression cases cover incompatible genres, flexible and strict radio, exclusions, Flow context, one/two-hop collaborations, exact albums, explicit regional scope, missing artists, reference album style, similar-current command, and a synthetic 4,000-track catalogue. The same test bodies were executed in an isolated JavaScript runtime before publishing; this is not a device benchmark.

## Research basis
- Vall et al., *Order, context and popularity bias in next-song recommendations* (2019): https://link.springer.com/article/10.1007/s13735-019-00169-8
- Schedl et al., *Current challenges and visions in music recommender systems research* (2018): https://link.springer.com/article/10.1007/s13735-018-0154-2
- *Feature-combination hybrid recommender systems for automated music playlist continuation* (2019): https://link.springer.com/article/10.1007/s11257-018-9215-8
- Spotify Research, *Algorithmic Effects on the Diversity of Consumption on Spotify* (2020): https://research.atspotify.com/2020/12/algorithmic-effects-on-the-diversity-of-consumption-on-spotify

These papers motivate contextual continuation, combining metadata and behavioral signals, and balancing novelty with relevance. The weights, thresholds, families and tests are Nøise-specific implementation decisions, not Spotify's algorithm.
