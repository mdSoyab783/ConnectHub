import { useCallback, useEffect, useState } from "react";

import { profileService } from "@/entities/user";

import { ProfileHeader } from "@/widgets/profile";
import { ProfileStats } from "@/widgets/profile";
import { AboutCard } from "@/widgets/profile";
import UserPosts from "./UserPosts.jsx";
import { EditProfileModal } from "@/widgets/profile";

import { useAuth } from "@/entities/session";

import "./Profile.css";

const Profile = () => {

  const [profile, setProfile] = useState(null);

  const [showModal, setShowModal] =
    useState(false);

  const { updateUser } = useAuth();


  // =========================================
  // LOAD PROFILE
  // =========================================

  const loadProfile = useCallback(async () => {

    try {

      const response =
        await profileService.getMyProfile();

      const updatedProfile =
        response.user;

      // =====================================
      // UPDATE PROFILE PAGE
      // =====================================

      setProfile(updatedProfile);


      // =====================================
      // UPDATE AUTH CONTEXT
      // =====================================

      updateUser({
        ...updatedProfile,
      });


    } catch (error) {

      console.log(
        "Profile loading error:",
        error
      );

    }
  }, [updateUser]);


  // =========================================
  // INITIAL LOAD
  // =========================================

  useEffect(() => {

    loadProfile();

  }, [loadProfile]);


  // =========================================
  // LOADING
  // =========================================

  if (!profile) {

    return (
      <div className="profile-loading">

        <div className="profile-loading-spinner"></div>

        <p>
          Loading profile...
        </p>

      </div>
    );
  }


  // =========================================
  // PROFILE PAGE
  // =========================================

  return (
    <div className="profile-page">


      {/* =====================================
          PROFILE HEADER
      ===================================== */}

      <section
        className="profile-section profile-header-section"
      >

        <ProfileHeader
          profile={profile}
          setProfile={setProfile}
          reloadProfile={loadProfile}
          openEditModal={() =>
            setShowModal(true)
          }
        />

      </section>


      {/* =====================================
          PROFILE STATS
      ===================================== */}

      <section className="profile-section">

        <ProfileStats
          profile={profile}
        />

      </section>


      {/* =====================================
          ABOUT
      ===================================== */}

      <section className="profile-section">

        <AboutCard
          profile={profile}
        />

      </section>


      {/* =====================================
          USER POSTS
      ===================================== */}

      <section
        className="profile-section profile-posts-section"
      >

        <UserPosts
          userId={profile._id}
        />

      </section>


      {/* =====================================
          EDIT PROFILE MODAL
      ===================================== */}

      {showModal && (

        <EditProfileModal
          profile={profile}
          reloadProfile={loadProfile}
          closeModal={() =>
            setShowModal(false)
          }
        />

      )}

    </div>
  );
};

export default Profile;