import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { profileService } from "@/entities/user";

import { ProfileHeader } from "@/widgets/profile";
import { ProfileStats } from "@/widgets/profile";
import { AboutCard } from "@/widgets/profile";
import UserPosts from "./UserPosts.jsx";

import { useAuth } from "@/entities/session";

const PublicProfile = () => {

  const { id } = useParams();

  const { user } = useAuth();

  const [profile, setProfile] = useState(null);

  const loadProfile = useCallback(async () => {

    try {

      const response = await profileService.getUserProfile(id);

      setProfile(response.profile);

    } catch (error) {

      console.log(error);

    }

  }, [id]);

  useEffect(() => {

    loadProfile();

  }, [loadProfile]);

  if (!profile) {
    return <h2>Loading...</h2>;
  }

  const isOwnProfile = user?._id === profile._id;

  return (

    <div className="profile-page">

      <ProfileHeader
        profile={profile}
        setProfile={setProfile}
        reloadProfile={loadProfile}
        isOwnProfile={isOwnProfile}
      />

      <ProfileStats profile={profile} />

      <AboutCard profile={profile} />

      <UserPosts userId={profile._id} />

    </div>

  );

};

export default PublicProfile;