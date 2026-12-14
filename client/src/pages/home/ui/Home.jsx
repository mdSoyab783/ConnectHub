import { useState } from "react";

import "./Home.css";

import { CreatePost } from "@/features/create-post";
import { Feed } from "@/widgets/feed";

const Home = () => {
  const [refreshFeed, setRefreshFeed] = useState(0);

  const handlePostCreated = () => {
    setRefreshFeed((prev) => prev + 1);
  };

  return (
    <div className="home-layout">

      <div className="feed-section">
        <CreatePost
          onPostCreated={handlePostCreated}
        />

        <Feed
          refreshTrigger={refreshFeed}
        />
      </div>

    </div>
  );
};

export default Home;