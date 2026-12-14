import { Routes, Route } from "react-router-dom";

import { MainLayout } from "@/widgets/layout";

import { Home } from "@/pages/home";
import { Login } from "@/pages/auth";
import { Register } from "@/pages/auth";
import { Profile } from "@/pages/profile";
import { PublicProfile } from "@/pages/profile";

import ProtectedRoute from "./ProtectedRoute.jsx";
import PublicRoute from "./PublicRoute.jsx";
import { Chat } from "@/pages/chat";
import { Friends } from "@/pages/friends";
import { Dashboard } from "@/pages/dashboard";
import { PostCollections } from "@/pages/post-collection";
import { Groups, GroupDetail } from "@/pages/groups";
import { Reels } from "@/pages/reels";
import { Marketplace } from "@/pages/marketplace";
import { Assistant } from "@/pages/assistant";
import { Notifications } from "@/pages/notifications";
import { Settings } from "@/pages/settings";
const AppRoutes = () => {
  return (
    <Routes>
      {[
        ["/friends", <Friends key="Friends" />],
        ["/dashboard", <Dashboard key="Dashboard" />],
        ["/saved", <PostCollections key="PostCollections" kind="saved" />],
        ["/memories", <PostCollections key="PostCollections" kind="memories" />],
        ["/posts/:id", <PostCollections key="PostCollections" kind="post" />],
        ["/groups", <Groups key="Groups" />],
        ["/groups/:id", <GroupDetail key="GroupDetail" />],
        ["/reels", <Reels key="Reels" />],
        ["/marketplace", <Marketplace key="Marketplace" />],
        ["/ai", <Assistant key="Assistant" />],
        ["/notifications", <Notifications key="Notifications" />],
        ["/settings", <Settings key="Settings" />],
      ].map(([path, page]) => <Route key={path} path={path} element={<ProtectedRoute><MainLayout>{page}</MainLayout></ProtectedRoute>} />)}

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <MainLayout>
              <Home />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <MainLayout>
              <Profile />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/users/:id"
        element={
          <ProtectedRoute>
            <MainLayout>
              <PublicProfile />
            </MainLayout>
          </ProtectedRoute>
        }
      />
{/* Chat - open Messenger */}
<Route
  path="/chat"
  element={
    <ProtectedRoute>
      <MainLayout>
        <Chat />
      </MainLayout>
    </ProtectedRoute>
  }
/>

{/* Chat - specific conversation */}
<Route
  path="/chat/:conversationId"
  element={
    <ProtectedRoute>
      <MainLayout>
        <Chat />
      </MainLayout>
    </ProtectedRoute>
  }
/>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />

      <Route
        path="/register"
        element={
          <PublicRoute>
            <Register />
          </PublicRoute>
        }
      />

    </Routes>
  );
};

export default AppRoutes;
