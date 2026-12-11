from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import ForumPost, User
from ..schemas import ForumPostCreate, ForumPostOut, to_schema
from ..auth import get_current_user

from ..services import notify

router = APIRouter(prefix="/api/forum", tags=["Community Forum"])


@router.get("/posts", response_model=List[ForumPostOut])
def list_forum_posts(
    tag: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Retrieve community discussions and success stories."""
    query = db.query(ForumPost)
    if tag and tag.lower() != "all":
        query = query.filter(ForumPost.tag.ilike(f"%{tag}%"))
    
    posts = query.order_by(ForumPost.created_at.desc()).all()
    results = []
    for p in posts:
        name = p.author.full_name if p.author else "Anonymous"
        role = p.author.role if p.author else "Member"
        results.append(to_schema(ForumPostOut, p, author_name=name, author_role=role))
    return results


@router.post("/posts", response_model=ForumPostOut, status_code=status.HTTP_201_CREATED)
def create_forum_post(
    post_in: ForumPostCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new discussion topic or share a success milestone."""
    new_post = ForumPost(
        user_id=current_user.id,
        title=post_in.title,
        content=post_in.content,
        tag=post_in.tag,
        likes_count=0
    )
    db.add(new_post)
    db.commit()
    db.refresh(new_post)

    return to_schema(ForumPostOut, new_post, author_name=current_user.full_name, author_role=current_user.role)


@router.post("/posts/{post_id}/like", response_model=ForumPostOut)
def like_forum_post(
    post_id: int,
    db: Session = Depends(get_db)
):
    """Upvote a community post."""
    post = db.query(ForumPost).filter(ForumPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    post.likes_count += 1
    db.commit()
    db.refresh(post)
    if post.likes_count in (1, 5, 10, 25, 50, 100):
        notify(db, post.user_id, "Your post is getting love ❤️",
               f"'{post.title}' reached {post.likes_count} like(s).", "community", "/?view=forum")

    name = post.author.full_name if post.author else "Anonymous"
    role = post.author.role if post.author else "Member"
    return to_schema(ForumPostOut, post, author_name=name, author_role=role)
