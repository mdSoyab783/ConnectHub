import { Link } from "react-router-dom";
import { Avatar } from "@/shared/ui";

export function Person({ user, children }) {
  if (!user?._id)
    return (
      <div className="community-person">
        <Avatar alt="Former member" size={44} />
        <span>Former member</span>
        {children}
      </div>
    );
  return (
    <div className="community-person">
      <Link to={`/users/${user._id}`}>
        <Avatar src={user.profileImage} alt={user.username} size={44} />
      </Link>
      <div className="community-person-name">
        <Link to={`/users/${user._id}`}>
          <strong>{user.fullName}</strong>
          <small>@{user.username}</small>
        </Link>
      </div>
      {children}
    </div>
  );
}
